from datetime import date, datetime, timedelta, timezone
import json
import uuid
from sqlalchemy.orm import Session
from app.models import (
    AuditLog,
    Collector,
    IncentiveLedger,
    MaterialCategory,
    MaterialTransaction,
    OrganizationBaseline,
    PickupSchedule,
    QualityGrade,
    TpaTicket,
    Tps3rUnit,
    User,
    WasteBatch,
    WasteSource,
    WeighingLog,
)
from app.security import encrypt_price, hash_password


def run_seed(db: Session) -> None:
    if db.query(User).first():
        return

    now = datetime.now(timezone.utc)
    default_pw = hash_password("password123")

    # 1. Users (4 Peran Utama + Sampel Pengepul B + Akun Shared Device DS-06)
    users = [
        User(user_id="USR-KADER-01", username="kader_ds01", password_hash=default_pw, full_name="Ibu Siti (Kader DS-01)", role="KADER_DESA", entity_ref_id="DS-01"),
        User(user_id="USR-KADER-06", username="kader_ds06", password_hash=default_pw, full_name="Petugas Balai Desa DS-06 (Shared)", role="KADER_DESA", entity_ref_id="DS-06"),
        User(user_id="USR-TPS-01", username="op_tps01", password_hash=default_pw, full_name="Joko Susanto (Operator TPS-01)", role="OPERATOR_TPS3R", entity_ref_id="TPS-01"),
        User(user_id="USR-COL-01", username="pengepul_01", password_hash=default_pw, full_name="CV Plastik Jaya (COL-01)", role="PENGEPUL", entity_ref_id="COL-01"),
        User(user_id="USR-COL-02", username="pengepul_02", password_hash=default_pw, full_name="UD Sumber Logam & Kertas (COL-02)", role="PENGEPUL", entity_ref_id="COL-02"),
        User(user_id="USR-DLH-01", username="admin_dlh", password_hash=default_pw, full_name="Admin DLH & Koperasi Kabupaten", role="ADMIN_DLH_KOPERASI", entity_ref_id=None),
    ]
    db.add_all(users)
    db.flush()

    # 2. TPS3R Units (3 Pilot)
    tps_units = [
        Tps3rUnit(tps3r_id="TPS-01", name="TPS3R Berkah Mandiri", location="Kec. Sukamaju", max_capacity_ton_per_month=120.0, scale_calibration_date=date(2026, 11, 1)),
        Tps3rUnit(tps3r_id="TPS-02", name="TPS3R Hijau Lestari", location="Kec. Wonocolo", max_capacity_ton_per_month=100.0, scale_calibration_date=date(2026, 11, 5)),
        Tps3rUnit(tps3r_id="TPS-03", name="TPS3R Sirkular Jaya", location="Kec. Rungkut", max_capacity_ton_per_month=110.0, scale_calibration_date=date(2026, 11, 10)),
    ]
    db.add_all(tps_units)

    # 3. Collectors (6 Mitra Pengepul)
    collectors = [
        Collector(collector_id="COL-01", name="CV Plastik Jaya", specialization_category="Plastik", is_verified=True),
        Collector(collector_id="COL-02", name="UD Sumber Logam & Kertas", specialization_category="Kertas & Logam", is_verified=True),
        Collector(collector_id="COL-03", name="PT Daur Ulang Nusantara", specialization_category="Plastik", is_verified=True),
        Collector(collector_id="COL-04", name="CV Kertas Makmur", specialization_category="Kertas", is_verified=True),
        Collector(collector_id="COL-05", name="UD Kaca & Logam Sejahtera", specialization_category="Logam/Kaca", is_verified=True),
        Collector(collector_id="COL-06", name="Koperasi Kompos Organik", specialization_category="Organik", is_verified=True),
    ]
    db.add_all(collectors)

    # 4. Waste Sources (6 Desa Pilot, 18 KK Contoh)
    desa_list = [
        ("DS-01", "Desa Sukamaju"),
        ("DS-02", "Desa Harapan Baru"),
        ("DS-03", "Desa Sumber Rejo"),
        ("DS-04", "Desa Karang Tengah"),
        ("DS-05", "Desa Mulyorejo"),
        ("DS-06", "Desa Pelosok Mandiri"),
    ]
    sources = []
    idx = 1
    for d_code, d_name in desa_list:
        for kk_i in range(1, 4):
            creator = "USR-KADER-06" if d_code == "DS-06" else "USR-KADER-01"
            sources.append(
                WasteSource(
                    source_id=f"SRC-{d_code}-{kk_i:03d}",
                    desa_code=d_code,
                    desa_name=d_name,
                    kk_number=f"351508010190{idx:04d}",
                    head_of_family=f"Warga {d_name} #{kk_i}",
                    status_aktif=(idx <= 10),  # ~55.5% aktif
                    registered_by=creator,
                )
            )
            idx += 1
    db.add_all(sources)

    # 5. Material Categories (5 Kategori Baku)
    categories = [
        MaterialCategory(category_id="ORG", category_name="Organik", min_ref_price_idr_per_kg=500.0, base_incentive_points_per_kg=20.0),
        MaterialCategory(category_id="PLS", category_name="Plastik", min_ref_price_idr_per_kg=3000.0, base_incentive_points_per_kg=50.0),
        MaterialCategory(category_id="KRT", category_name="Kertas/Karton", min_ref_price_idr_per_kg=2000.0, base_incentive_points_per_kg=35.0),
        MaterialCategory(category_id="LGK", category_name="Logam/Kaca", min_ref_price_idr_per_kg=4500.0, base_incentive_points_per_kg=60.0),
        MaterialCategory(category_id="RSD", category_name="Residu", min_ref_price_idr_per_kg=0.0, base_incentive_points_per_kg=0.0),
    ]
    db.add_all(categories)

    # 6. Quality Grades (A/B/C)
    grades = [
        QualityGrade(grade_code="GRADE_A", max_contamination_pct=15.0, incentive_multiplier=1.0, description="Bersih terpilah (kontaminasi <= 15%)"),
        QualityGrade(grade_code="GRADE_B", max_contamination_pct=25.0, incentive_multiplier=0.7, description="Kontaminasi sedang (16% - 25%)"),
        QualityGrade(grade_code="GRADE_C", max_contamination_pct=100.0, incentive_multiplier=0.0, description="Kontaminasi tinggi (> 25%), dialihkan ke residu"),
    ]
    db.add_all(grades)

    # 7. Organization Baselines (5 Sasaran MOV)
    baselines = [
        OrganizationBaseline(baseline_id="BASE-TPA", metric_name="Volume Sampah ke TPA", baseline_value=900.0, target_mov_value=720.0, unit="ton/bulan"),
        OrganizationBaseline(baseline_id="BASE-COST", metric_name="Biaya Bersih Pengelolaan", baseline_value=420000.0, target_mov_value=357000.0, unit="IDR/ton"),
        OrganizationBaseline(baseline_id="BASE-MASS", metric_name="Akurasi Neraca Massa", baseline_value=75.0, target_mov_value=92.0, unit="%"),
        OrganizationBaseline(baseline_id="BASE-CONTAM", metric_name="Tingkat Kontaminasi Material", baseline_value=28.0, target_mov_value=15.0, unit="%"),
        OrganizationBaseline(baseline_id="BASE-HH", metric_name="Partisipasi Rumah Tangga Aktif", baseline_value=30.0, target_mov_value=60.0, unit="%"),
    ]
    db.add_all(baselines)
    db.flush()

    # 8. Pickup Schedules (4 Jadwal Ritase)
    schedules = [
        PickupSchedule(schedule_id="SCH-001", desa_code="DS-01", tps3r_id="TPS-01", scheduled_date=date.today(), vehicle_plate="W-8821-UP", status="IN_TRANSIT"),
        PickupSchedule(schedule_id="SCH-002", desa_code="DS-02", tps3r_id="TPS-01", scheduled_date=date.today(), vehicle_plate="W-8822-UP", status="SCHEDULED"),
        PickupSchedule(schedule_id="SCH-003", desa_code="DS-03", tps3r_id="TPS-02", scheduled_date=date.today(), vehicle_plate="W-8823-UP", status="COMPLETED"),
        PickupSchedule(schedule_id="SCH-004", desa_code="DS-06", tps3r_id="TPS-03", scheduled_date=date.today(), vehicle_plate="W-8824-UP", status="SCHEDULED"),
    ]
    db.add_all(schedules)
    db.flush()

    # 9. 16 Sample Waste Batches + Weighing + Transactions + Incentives
    # 5 TERDAFTAR_SUMBER
    for i in range(1, 6):
        db.add(
            WasteBatch(
                batch_id=f"BAT-ID-{i:03d}",
                batch_code=f"BATCH-DS01-00{i:02d}",
                source_id="SRC-DS-01-001",
                category_id="PLS",
                schedule_id="SCH-001",
                source_weight_kg=10.0 + i,
                status="TERDAFTAR_SUMBER",
                client_sync_uuid=str(uuid.uuid5(uuid.NAMESPACE_DNS, f"seed-batch-{i}")),
                created_by="USR-KADER-01",
                created_at=now - timedelta(hours=4),
            )
        )

    # 5 TERVERIFIKASI_TPS3R
    for i in range(6, 11):
        b_id = f"BAT-ID-{i:03d}"
        src_w = 20.0
        net_w = 18.0
        db.add(
            WasteBatch(
                batch_id=b_id,
                batch_code=f"BATCH-DS01-00{i:02d}",
                source_id="SRC-DS-01-002",
                category_id="KRT",
                schedule_id="SCH-001",
                source_weight_kg=src_w,
                verified_net_weight_kg=net_w,
                grade_code="GRADE_A",
                status="TERVERIFIKASI_TPS3R",
                client_sync_uuid=str(uuid.uuid5(uuid.NAMESPACE_DNS, f"seed-batch-{i}")),
                created_by="USR-KADER-01",
                created_at=now - timedelta(hours=6),
            )
        )
        db.add(
            WeighingLog(
                weighing_id=f"WGH-{i:03d}",
                batch_id=b_id,
                tps3r_id="TPS-01",
                gross_weight_kg=src_w,
                contamination_pct=10.0,
                net_weight_kg=net_w,
                weight_variance_kg=-2.0,
                operator_id="USR-TPS-01",
                verified_at=now - timedelta(hours=3),
            )
        )

    # 6 TERJUAL_PENGEPUL / CLAIMED (3 COL-01, 3 COL-02 untuk uji privasi harga)
    for i in range(11, 17):
        b_id = f"BAT-ID-{i:03d}"
        is_col1 = i <= 13
        col_id = "COL-01" if is_col1 else "COL-02"
        price = 3200.0 if is_col1 else 3450.0
        net_w = 45.0 if is_col1 else 60.0
        is_claimed = i in (11, 14)

        db.add(
            WasteBatch(
                batch_id=b_id,
                batch_code=f"BATCH-DS01-00{i:02d}",
                source_id="SRC-DS-01-001",
                category_id="PLS",
                schedule_id="SCH-001",
                source_weight_kg=net_w + 2.0,
                verified_net_weight_kg=net_w,
                grade_code="GRADE_A",
                status="CLAIMED" if is_claimed else "TERJUAL_PENGEPUL",
                client_sync_uuid=str(uuid.uuid5(uuid.NAMESPACE_DNS, f"seed-batch-{i}")),
                created_by="USR-KADER-01",
                created_at=now - timedelta(days=1),
            )
        )
        db.flush()
        db.add(
            WeighingLog(
                weighing_id=f"WGH-{i:03d}",
                batch_id=b_id,
                tps3r_id="TPS-01",
                gross_weight_kg=net_w + 2.0,
                contamination_pct=4.0,
                net_weight_kg=net_w,
                weight_variance_kg=-2.0,
                operator_id="USR-TPS-01",
                verified_at=now - timedelta(hours=20),
            )
        )
        db.add(
            MaterialTransaction(
                transaction_id=f"TRX-10{i - 10}",
                batch_id=b_id,
                collector_id=col_id,
                sold_weight_kg=net_w,
                unit_price_encrypted=encrypt_price(price),
                total_amount_encrypted=encrypt_price(price * net_w),
                transacted_at=now - timedelta(hours=18),
            )
        )
        if is_claimed:
            db.add(
                IncentiveLedger(
                    ledger_id=f"LDG-{i:03d}",
                    batch_id=b_id,
                    source_id="SRC-DS-01-001",
                    points_awarded=net_w * 50.0,
                    claim_status="CLAIMED",
                    approved_by="USR-DLH-01",
                    claimed_at=now - timedelta(hours=12),
                )
            )

    # 10. 4 Tiket TPA & Audit Log Awal
    for t_i in range(1, 5):
        db.add(
            TpaTicket(
                ticket_id=f"TKT-{t_i:03d}",
                tps3r_id="TPS-01",
                ticket_number=f"TPA-202612-{t_i:04d}",
                residue_weight_ton=190.0,
                disposal_cost_idr=190.0 * 380000.0,
                recorded_at=now - timedelta(days=t_i),
            )
        )

    db.add(
        AuditLog(
            log_id="LOG-INIT-001",
            actor_user_id="USR-DLH-01",
            action_type="SYSTEM_SEEDED",
            target_entity_id="SYSTEM",
            details_json=json.dumps({"message": "Initial 14-table seed completed"}),
            created_at=now,
        )
    )
    db.commit()
