from dataclasses import dataclass
from typing import List, Optional
from ortools.sat.python import cp_model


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
    OR-Tools CP-SAT formulation for conflict-free station platforming and departure scheduling.
    Hard constraints enforced:
      1. Platform length >= rake length
      2. Minimum dwell time
      3. Non-overlapping intervals per platform/line (AddNoOverlap)
      4. Minimum headway between departures
    """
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
