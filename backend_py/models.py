from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

Base = declarative_base()


class StationModel(Base):
    __tablename__ = "stations"
    code = Column(String(10), primary_key=True)
    name = Column(String(100), nullable=False)
    division = Column(String(100), default="Sonpur Division (ECR)")
    km_marker = Column(Float, default=0.0)
    min_headway_min = Column(Integer, default=4)


class PlatformLineModel(Base):
    __tablename__ = "platform_lines"
    id = Column(String(40), primary_key=True)
    station_code = Column(String(10), nullable=False, index=True)
    code = Column(String(20), nullable=False)
    line_type = Column(String(20), default="platform")
    length_meters = Column(Integer, nullable=False)
    direction = Column(String(10), default="BOTH")


class BlockSectionModel(Base):
    __tablename__ = "block_sections"
    id = Column(String(40), primary_key=True)
    from_station = Column(String(10), nullable=False)
    to_station = Column(String(10), nullable=False)
    distance_km = Column(Float, nullable=False)
    max_speed_kmph = Column(Integer, nullable=False)
    track_type = Column(String(10), default="double")
    min_headway_min = Column(Integer, default=4)


class TrainModel(Base):
    __tablename__ = "trains"
    train_number = Column(String(20), primary_key=True)
    name = Column(String(120), nullable=False)
    category = Column(String(40), nullable=False)
    priority_weight = Column(Integer, default=5)
    rake_length_meters = Column(Integer, default=550)
    direction = Column(String(4), default="UP")
    min_dwell_min = Column(Integer, default=4)


class AuditLogModel(Base):
    __tablename__ = "audit_logs"
    id = Column(String(60), primary_key=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    user_name = Column(String(80), nullable=False)
    user_role = Column(String(40), nullable=False)
    station_code = Column(String(10), nullable=False)
    action_type = Column(String(30), nullable=False)
    target_id = Column(String(60), nullable=False)
    summary = Column(Text, nullable=False)
    reason = Column(Text, nullable=False)


import os


def get_session_factory(database_url: str | None = None):
    if database_url is None:
        default_url = (
            "sqlite:////tmp/tracksense_py.db"
            if os.environ.get("VERCEL")
            else "sqlite:///./tracksense_py.db"
        )
        database_url = os.environ.get("DATABASE_URL", default_url)
    engine = create_engine(database_url, future=True)
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False, autocommit=False)
