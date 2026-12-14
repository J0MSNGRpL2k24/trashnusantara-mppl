import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, username: str) -> dict:
    res = client.post("/api/v1/auth/login", json={"username": username, "password": "password123"})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_tc01_auth_and_rbac_scoping(client: TestClient):
    kader_hdr = _login(client, "kader_ds01")
    me = client.get("/api/v1/auth/me", headers=kader_hdr)
    assert me.status_code == 200
    assert me.json()["role"] == "KADER_DESA"

    # Kader Desa dilarang mengakses endpoint verifikasi TPS3R (403 Forbidden)
    forbidden = client.post(
        "/api/v1/weighings/verify",
        headers=kader_hdr,
        json={
            "batch_code": "BATCH-DS01-0001",
            "tps3r_id": "TPS-01",
            "gross_weight_kg": 10.0,
            "contamination_pct": 5.0,
            "grade_code": "GRADE_A",
            "client_sync_uuid": str(uuid.uuid4()),
        },
    )
    assert forbidden.status_code == 403


def test_tc02_idempotent_batch_creation_and_blind_courier(client: TestClient):
    kader_hdr = _login(client, "kader_ds01")
    sync_uuid = str(uuid.uuid4())
    payload = {
        "source_id": "SRC-DS-01-001",
        "category_id": "PLS",
        "source_weight_kg": 14.5,
        "client_sync_uuid": sync_uuid,
    }
    r1 = client.post("/api/v1/batches", headers=kader_hdr, json=payload)
    assert r1.status_code == 201
    code1 = r1.json()["data"]["batch_code"]
    assert r1.json()["data"]["schedule_id"] == "SCH-001"  # Tertaut jadwal aktif (Blind Courier)

    # Kirim ulang UUID yang sama -> harus mengembalikan batch_code identik tanpa duplikasi
    r2 = client.post("/api/v1/batches", headers=kader_hdr, json=payload)
    assert r2.status_code == 201
    assert r2.json()["data"]["batch_code"] == code1


def test_tc03_tps3r_verification_and_anti_double_counting(client: TestClient):
    tps_hdr = _login(client, "op_tps01")
    verify_payload = {
        "batch_code": "BATCH-DS01-0001",
        "tps3r_id": "TPS-01",
        "gross_weight_kg": 11.0,
        "contamination_pct": 10.0,
        "grade_code": "GRADE_A",
        "client_sync_uuid": str(uuid.uuid4()),
    }
    ok = client.post("/api/v1/weighings/verify", headers=tps_hdr, json=verify_payload)
    assert ok.status_code == 200
    assert ok.json()["data"]["verified_net_weight_kg"] == 9.9

    # Scan ulang batch yang sama -> harus ditolak 409 Conflict
    dup = client.post("/api/v1/weighings/verify", headers=tps_hdr, json=verify_payload)
    assert dup.status_code == 409
    assert dup.json()["detail"]["error_code"] == "ERR_DOUBLE_COUNTING_PREVENTED"


def test_tc04_grade_c_diverted_to_residue(client: TestClient):
    tps_hdr = _login(client, "op_tps01")
    res = client.post(
        "/api/v1/weighings/verify",
        headers=tps_hdr,
        json={
            "batch_code": "BATCH-DS01-0002",
            "tps3r_id": "TPS-01",
            "gross_weight_kg": 12.0,
            "contamination_pct": 35.0,
            "grade_code": "GRADE_C",
            "client_sync_uuid": str(uuid.uuid4()),
        },
    )
    assert res.status_code == 200
    assert res.json()["data"]["current_status"] == "RESIDU_TPA"
    assert res.json()["data"]["estimated_incentive_points"] == 0.0


def test_tc05_collector_price_encryption_privacy(client: TestClient):
    col1_hdr = _login(client, "pengepul_01")
    res = client.get("/api/v1/transactions", headers=col1_hdr)
    assert res.status_code == 200
    txs = res.json()["transactions"]

    col1_tx = [t for t in txs if t["collector_id"] == "COL-01"]
    col2_tx = [t for t in txs if t["collector_id"] == "COL-02"]

    assert len(col1_tx) >= 1 and col1_tx[0]["unit_price_idr"] is not None
    assert len(col2_tx) >= 1 and col2_tx[0]["unit_price_idr"] is None
    assert col2_tx[0]["privacy_state"] == "ENCRYPTED_RESTRICTED"


def test_tc06_incentive_claim_and_double_claim_block(client: TestClient):
    admin_hdr = _login(client, "admin_dlh")
    c1 = client.post("/api/v1/incentives/claim", headers=admin_hdr, json={"batch_code": "BATCH-DS01-0012"})
    assert c1.status_code == 200
    assert c1.json()["data"]["claim_status"] == "CLAIMED"

    # Klaim ulang batch yang sama -> 409 Conflict
    c2 = client.post("/api/v1/incentives/claim", headers=admin_hdr, json={"batch_code": "BATCH-DS01-0012"})
    assert c2.status_code == 409


def test_tc07_offline_sync_batch_push_and_dashboard_kpi(client: TestClient):
    kader_hdr = _login(client, "kader_ds06")
    u1 = str(uuid.uuid4())
    sync_res = client.post(
        "/api/v1/sync/push",
        headers=kader_hdr,
        json={
            "items": [
                {
                    "entity_type": "BATCH_CREATE",
                    "client_sync_uuid": u1,
                    "payload": {"source_id": "SRC-DS-06-001", "category_id": "ORG", "source_weight_kg": 8.0},
                },
                {
                    "entity_type": "BATCH_CREATE",
                    "client_sync_uuid": u1,
                    "payload": {"source_id": "SRC-DS-06-001", "category_id": "ORG", "source_weight_kg": 8.0},
                },
            ]
        },
    )
    assert sync_res.status_code == 200
    statuses = [r["status"] for r in sync_res.json()["results"]]
    assert statuses == ["SYNCED", "DEDUPLICATED"]

    admin_hdr = _login(client, "admin_dlh")
    dash = client.get("/api/v1/dashboard/residue", headers=admin_hdr)
    assert dash.status_code == 200
    assert "tpa_waste_ton_month" in dash.json()["kpi_comparison"]
