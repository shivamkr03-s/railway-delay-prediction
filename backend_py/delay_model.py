import numpy as np
import torch
import torch.nn as nn
import lightgbm as lgb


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

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        out, _ = self.gru(x)
        return self.head(out[:, -1, :]).squeeze(-1)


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

    # Train PyTorch GRU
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

    # Train LightGBM baseline
    gbm = lgb.LGBMRegressor(n_estimators=80, max_depth=4, random_state=seed, verbose=-1)
    gbm.fit(X_tr, y_tr)
    gbm_pred = gbm.predict(X_te)
    gbm_mae = float(np.mean(np.abs(gbm_pred - y_te)))

    return {"gru_mae": round(gru_mae, 2), "lightgbm_mae": round(gbm_mae, 2)}
