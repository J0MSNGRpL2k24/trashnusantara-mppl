from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    String,
    Text,
)
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


# --- A. KELOMPOK TABEL MASTER EKOSISTEM (4 TABEL) ---

class User(Base):
    __tablename__ = "users"

    user_id = Column(String(36), primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    role = Column(String(30), nullable=False)  # KADER_DESA, OPERATOR_TPS3R, PENGEPUL, ADMIN_DLH_KOPERASI
    entity_ref_id = Column(String(36), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class WasteSource(Base):
    __tablename__ = "waste_sources"

    source_id = Column(String(36), primary_key=True, index=True)
    desa_code = Column(String(15), nullable=False, index=True)
    desa_name = Column(String(100), nullable=False)
    kk_number = Column(String(20), unique=True, nullable=False)
    head_of_family = Column(String(100), nullable=False)
    status_aktif = Column(Boolean, default=True, nullable=False)
    registered_by = Column(String(36), ForeignKey("users.user_id"), nullable=False)


class Tps3rUnit(Base):
    __tablename__ = "tps3r_units"

    tps3r_id = Column(String(15), primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    location = Column(String(150), nullable=False)
    max_capacity_ton_per_month = Column(Float, nullable=False)
    scale_calibration_date = Column(Date, nullable=False)


class Collector(Base):
    __tablename__ = "collectors"

    collector_id = Column(String(15), primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    specialization_category = Column(String(50), nullable=False)
    is_verified = Column(Boolean, default=True, nullable=False)


# --- B. KELOMPOK TABEL PARAMETER REFERENSI & BASELINE (3 TABEL) ---

class MaterialCategory(Base):
    __tablename__ = "material_categories"

    category_id = Column(String(10), primary_key=True)  # ORG, PLS, KRT, LGK, RSD
    category_name = Column(String(50), nullable=False)
    min_ref_price_idr_per_kg = Column(Float, nullable=False)
    base_incentive_points_per_kg = Column(Float, nullable=False)


class QualityGrade(Base):
    __tablename__ = "quality_grades"

    grade_code = Column(String(15), primary_key=True)  # GRADE_A, GRADE_B, GRADE_C
    max_contamination_pct = Column(Float, nullable=False)
    incentive_multiplier = Column(Float, nullable=False)
    description = Column(String(150), nullable=False)


class OrganizationBaseline(Base):
    __tablename__ = "organization_baselines"

    baseline_id = Column(String(20), primary_key=True)
    metric_name = Column(String(100), nullable=False)
    baseline_value = Column(Float, nullable=False)
    target_mov_value = Column(Float, nullable=False)
    unit = Column(String(30), nullable=False)


# --- C. KELOMPOK TABEL TRANSAKSI, LOGISTIK, INSENTIF & AUDIT (7 TABEL) ---

class PickupSchedule(Base):
    __tablename__ = "pickup_schedules"

    schedule_id = Column(String(36), primary_key=True, index=True)
    desa_code = Column(String(15), nullable=False, index=True)
    tps3r_id = Column(String(15), ForeignKey("tps3r_units.tps3r_id"), nullable=False)
    scheduled_date = Column(Date, nullable=False)
    vehicle_plate = Column(String(20), nullable=False)
    status = Column(String(20), nullable=False, default="SCHEDULED")  # SCHEDULED, IN_TRANSIT, COMPLETED


class WasteBatch(Base):
    __tablename__ = "waste_batches"

    batch_id = Column(String(36), primary_key=True, index=True)
    batch_code = Column(String(30), unique=True, nullable=False, index=True)
    source_id = Column(String(36), ForeignKey("waste_sources.source_id"), nullable=False)
    category_id = Column(String(10), ForeignKey("material_categories.category_id"), nullable=False)
    schedule_id = Column(String(36), ForeignKey("pickup_schedules.schedule_id"), nullable=True)
    source_weight_kg = Column(Float, nullable=False)
    verified_net_weight_kg = Column(Float, nullable=True)
    grade_code = Column(String(15), ForeignKey("quality_grades.grade_code"), nullable=True)
    status = Column(String(30), nullable=False, default="TERDAFTAR_SUMBER")
    client_sync_uuid = Column(String(36), unique=True, nullable=False, index=True)
    created_by = Column(String(36), ForeignKey("users.user_id"), nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class WeighingLog(Base):
    __tablename__ = "weighing_logs"

    weighing_id = Column(String(36), primary_key=True, index=True)
    batch_id = Column(String(36), ForeignKey("waste_batches.batch_id"), unique=True, nullable=False)
    tps3r_id = Column(String(15), ForeignKey("tps3r_units.tps3r_id"), nullable=False)
    gross_weight_kg = Column(Float, nullable=False)
    contamination_pct = Column(Float, nullable=False)
    net_weight_kg = Column(Float, nullable=False)
    weight_variance_kg = Column(Float, nullable=False)
    operator_id = Column(String(36), ForeignKey("users.user_id"), nullable=False)
    verified_at = Column(DateTime, default=utcnow, nullable=False)


class MaterialTransaction(Base):
    __tablename__ = "material_transactions"

    transaction_id = Column(String(36), primary_key=True, index=True)
    batch_id = Column(String(36), ForeignKey("waste_batches.batch_id"), unique=True, nullable=False)
    collector_id = Column(String(15), ForeignKey("collectors.collector_id"), nullable=False)
    sold_weight_kg = Column(Float, nullable=False)
    unit_price_encrypted = Column(Text, nullable=False)
    total_amount_encrypted = Column(Text, nullable=False)
    transacted_at = Column(DateTime, default=utcnow, nullable=False)


class IncentiveLedger(Base):
    __tablename__ = "incentive_ledgers"

    ledger_id = Column(String(36), primary_key=True, index=True)
    batch_id = Column(String(36), ForeignKey("waste_batches.batch_id"), unique=True, nullable=False)
    source_id = Column(String(36), ForeignKey("waste_sources.source_id"), nullable=False)
    points_awarded = Column(Float, nullable=False)
    claim_status = Column(String(20), nullable=False, default="PENDING_APPROVAL")  # PENDING_APPROVAL, CLAIMED
    approved_by = Column(String(36), ForeignKey("users.user_id"), nullable=True)
    claimed_at = Column(DateTime, nullable=True)


class TpaTicket(Base):
    __tablename__ = "tpa_tickets"

    ticket_id = Column(String(36), primary_key=True, index=True)
    tps3r_id = Column(String(15), ForeignKey("tps3r_units.tps3r_id"), nullable=False)
    ticket_number = Column(String(40), unique=True, nullable=False)
    residue_weight_ton = Column(Float, nullable=False)
    disposal_cost_idr = Column(Float, nullable=False)
    recorded_at = Column(DateTime, default=utcnow, nullable=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    log_id = Column(String(36), primary_key=True, index=True)
    actor_user_id = Column(String(36), ForeignKey("users.user_id"), nullable=False)
    action_type = Column(String(50), nullable=False)
    target_entity_id = Column(String(36), nullable=False)
    details_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)
