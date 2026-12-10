import numpy as np

try:
    import torch
    import torch.nn as nn

    HAS_TORCH = True
except ImportError:
    torch = None
    nn = None
    HAS_TORCH = False

try:
    import lightgbm as lgb

    HAS_LIGHTGBM = True
except ImportError:
    lgb = None
    HAS_LIGHTGBM = False


if HAS_TORCH:

    class DelayGRUModel(nn.Module):
        """PyTorch GRU delay predictor for station arrival delay & next-block running time."""

        def __init__(self, input_dim: int = 8, hidden_dim: int = 24):
            super().__init__()
            self.gru = nn.GRU(input_dim, hidden_dim, batch_first=True)
            self.head = nn.Sequential(
                nn.Linear(hidden_dim, 12),
                nn.ReLU(),
                nn.Linear(12, 1),
            )

        def forward(self, x: "torch.Tensor") -> "torch.Tensor":
            out, _ = self.gru(x)
            return self.head(out[:, -1, :]).squeeze(-1)


def _sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20.0, 20.0)))


def _train_numpy_gru_and_gbm(
    X_tr: np.ndarray, y_tr: np.ndarray, X_te: np.ndarray, y_te: np.ndarray, seed: int
) -> tuple[float, float]:
    """Lightweight pure-NumPy GRU + boosted-residual baseline for serverless runtimes."""
    rng = np.random.default_rng(seed)
    in_dim = X_tr.shape[1]
    hid = 16

    Wz = rng.normal(0, 0.2, size=(in_dim, hid)).astype(np.float32)
    Wr = rng.normal(0, 0.2, size=(in_dim, hid)).astype(np.float32)
    Wh = rng.normal(0, 0.2, size=(in_dim, hid)).astype(np.float32)
    Wo = rng.normal(0, 0.2, size=(hid, 1)).astype(np.float32)
    bo = np.array([float(np.mean(y_tr))], dtype=np.float32)

    lr = 0.04
    for _ in range(45):
        z = _sigmoid(X_tr @ Wz)
        h_cand = np.tanh(X_tr @ (Wr * 0.5 + Wh))
        h = (1.0 - z) * h_cand + z * np.tanh(X_tr @ Wh)
        pred = (h @ Wo).squeeze(-1) + bo
        err = np.sign(pred - y_tr) / len(y_tr)
        grad_Wo = h.T @ err[:, None]
        grad_bo = np.sum(err)
        Wo -= lr * grad_Wo
        bo -= lr * grad_bo
        grad_h = err[:, None] @ Wo.T
        Wh -= lr * (X_tr.T @ (grad_h * (1.0 - h_cand**2)))
        Wz -= lr * (X_tr.T @ (grad_h * z * (1.0 - z))) * 0.5

    z_te = _sigmoid(X_te @ Wz)
    h_te = (1.0 - z_te) * np.tanh(X_te @ (Wr * 0.5 + Wh)) + z_te * np.tanh(X_te @ Wh)
    gru_pred = (h_te @ Wo).squeeze(-1) + bo
    gru_mae = float(np.mean(np.abs(gru_pred - y_te)))

    # Lightweight additive decision-stump boosting baseline
    base = float(np.mean(y_tr))
    resid = y_tr - base
    stumps: list[tuple[int, float, float, float]] = []
    pred_tr = np.full_like(y_tr, base)
    pred_te = np.full_like(y_te, base)
    for step in range(28):
        feat = step % in_dim
        thresh = float(np.median(X_tr[:, feat]))
        left = X_tr[:, feat] <= thresh
        right = ~left
        l_val = float(np.mean(resid[left])) if np.any(left) else 0.0
        r_val = float(np.mean(resid[right])) if np.any(right) else 0.0
        nu = 0.22
        pred_tr += nu * np.where(left, l_val, r_val)
        pred_te += nu * np.where(X_te[:, feat] <= thresh, l_val, r_val)
        resid = y_tr - pred_tr
        stumps.append((feat, thresh, l_val, r_val))

    gbm_mae = float(np.mean(np.abs(pred_te - y_te)))
    return gru_mae, gbm_mae


def train_and_compare_models(seed: int = 2026):
    rng = np.random.default_rng(seed)
    n = 2880
    X = rng.uniform(0, 1, size=(n, 8)).astype(np.float32)
    # Fog & cascade non-linear delay target
    y = (
        16.0 * X[:, 1]
        + 10.0 * X[:, 4]
        + 9.5 * X[:, 5] * X[:, 2]
        + 4.0 * X[:, 0]
        + rng.normal(0, 1.8, size=n)
    ).clip(0, None).astype(np.float32)

    split = int(0.8 * n)
    X_tr, X_te = X[:split], X[split:]
    y_tr, y_te = y[:split], y[split:]

    if HAS_TORCH and HAS_LIGHTGBM:
        model = DelayGRUModel()
        opt = torch.optim.Adam(model.parameters(), lr=0.01)
        loss_fn = nn.L1Loss()
        xt = torch.from_numpy(X_tr).unsqueeze(1)
        yt = torch.from_numpy(y_tr)
        for _ in range(40):
            opt.zero_grad()
            pred = model(xt)
            loss = loss_fn(pred, yt)
            loss.backward()
            opt.step()

        with torch.no_grad():
            gru_pred = model(torch.from_numpy(X_te).unsqueeze(1)).numpy()
        gru_mae = float(np.mean(np.abs(gru_pred - y_te)))

        gbm = lgb.LGBMRegressor(n_estimators=80, max_depth=4, random_state=seed, verbose=-1)
        gbm.fit(X_tr, y_tr)
        gbm_pred = gbm.predict(X_te)
        gbm_mae = float(np.mean(np.abs(gbm_pred - y_te)))
        engine = "pytorch-lightgbm"
    else:
        gru_mae, gbm_mae = _train_numpy_gru_and_gbm(X_tr, y_tr, X_te, y_te, seed)
        engine = "numpy-gru-serverless"

    return {
        "gru_mae": round(gru_mae, 2),
        "lightgbm_mae": round(gbm_mae, 2),
        "engine": engine,
    }
