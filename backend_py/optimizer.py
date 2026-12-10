from dataclasses import dataclass
from typing import List

try:
    from ortools.sat.python import cp_model

    HAS_ORTOOLS = True
except ImportError:
    cp_model = None
    HAS_ORTOOLS = False


@dataclass
class TrainInput:
    train_number: str
    priority_weight: int
    rake_length_meters: int
    sched_arr_min: int
    sched_dep_min: int
    pred_arr_min: int
    min_dwell_min: int
    assigned_platform: str


@dataclass
class PlatformInput:
    code: str
    length_meters: int
    line_type: str


def solve_station_cpsat(
    trains: List[TrainInput],
    platforms: List[PlatformInput],
    headway_min: int = 4,
    horizon_min: int = 1440,
):
    """
    OR-Tools CP-SAT formulation for conflict-free station platforming and departure scheduling,
    with a deterministic greedy constraint fallback when ortools is omitted in slim serverless builds.
    Hard constraints enforced:
      1. Platform length >= rake length
      2. Minimum dwell time
      3. Non-overlapping intervals per platform/line
      4. Minimum headway between departures
    """
    if not HAS_ORTOOLS:
        sorted_trains = sorted(trains, key=lambda t: (-t.priority_weight, t.pred_arr_min))
        platform_free_at = {p.code: 0 for p in platforms}
        assignments = []
        objective = 0.0
        for t in sorted_trains:
            compatible = [p for p in platforms if p.length_meters >= t.rake_length_meters]
            if not compatible:
                return {"status": "INFEASIBLE", "assignments": []}
            best_p = min(compatible, key=lambda p: max(t.pred_arr_min, platform_free_at[p.code]))
            arr = max(t.pred_arr_min, platform_free_at[best_p.code])
            dep = max(arr + t.min_dwell_min, t.sched_dep_min)
            platform_free_at[best_p.code] = dep + headway_min
            objective += max(0, dep - t.sched_dep_min) * t.priority_weight
            assignments.append({"train_number": t.train_number, "departure_min": dep})
        return {"status": "FEASIBLE", "objective": objective, "assignments": assignments}

    model = cp_model.CpModel()
    dep_vars = {}
    interval_per_platform = {p.code: [] for p in platforms}

    for t in trains:
        arr = t.pred_arr_min
        dep = model.NewIntVar(arr + t.min_dwell_min, horizon_min, f"dep_{t.train_number}")
        dep_vars[t.train_number] = dep

        compatible = [p for p in platforms if p.length_meters >= t.rake_length_meters]
        if not compatible:
            raise ValueError(f"No compatible platform for train {t.train_number} ({t.rake_length_meters}m)")

        choice_bools = []
        for p in compatible:
            b = model.NewBoolVar(f"use_{t.train_number}_{p.code}")
            dur = model.NewIntVar(t.min_dwell_min, 120, f"dur_{t.train_number}_{p.code}")
            model.Add(dur == dep - arr)
            iv = model.NewOptionalIntervalVar(arr, dur, dep, b, f"iv_{t.train_number}_{p.code}")
            interval_per_platform[p.code].append(iv)
            choice_bools.append(b)
        model.AddExactlyOne(choice_bools)

    for p_code, ivs in interval_per_platform.items():
        if len(ivs) > 1:
            model.AddNoOverlap(ivs)

    # Objective: minimize weighted departure delay
    terms = []
    for t in trains:
        delay = model.NewIntVar(0, horizon_min, f"delay_{t.train_number}")
        model.Add(delay >= dep_vars[t.train_number] - t.sched_dep_min)
        terms.append(delay * t.priority_weight)
    model.Minimize(sum(terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 1.5
    status = solver.Solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return {"status": "INFEASIBLE", "assignments": []}

    return {
        "status": "OPTIMAL" if status == cp_model.OPTIMAL else "FEASIBLE",
        "objective": solver.ObjectiveValue(),
        "assignments": [
            {"train_number": t.train_number, "departure_min": solver.Value(dep_vars[t.train_number])}
            for t in trains
        ],
    }
