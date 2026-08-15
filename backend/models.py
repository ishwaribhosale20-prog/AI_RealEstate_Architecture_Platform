from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class FloorRequest(BaseModel):
    bedrooms: int = Field(..., ge=0, le=8)
    bathrooms: int = Field(..., ge=0, le=8)
    parking: str = Field(default="None", pattern=r"^(None|1 Car|2 Cars)$")
    kitchen: bool = True
    living: bool = True
    dining: bool = True
    utility: bool = False


class PlanRequest(BaseModel):
    plot_width: int = Field(..., gt=0, description="Plot width in feet")
    plot_length: int = Field(..., gt=0, description="Plot length in feet")
    budget: int = Field(..., gt=0, description="Budget in rupees")

    floors: List[FloorRequest] = Field(..., min_length=1, max_length=4)

    bedrooms: Optional[int] = Field(default=None, ge=0, le=8)
    bathrooms: Optional[int] = Field(default=None, ge=0, le=8)
    parking: Optional[str] = Field(
        default=None,
        pattern=r"^(None|1 Car|2 Cars)$",
    )
    kitchen: Optional[bool] = None
    living: Optional[bool] = None
    dining: Optional[bool] = None

    # Explicit site setbacks in feet. These define the maximum building footprint.
    front_setback: float = Field(default=5, ge=0, description="Front setback in feet")
    rear_setback: float = Field(default=5, ge=0, description="Rear setback in feet")
    left_setback: float = Field(default=3, ge=0, description="Left setback in feet")
    right_setback: float = Field(default=3, ge=0, description="Right setback in feet")
    ground_floor_height: float = Field(default=10, gt=0, description="Ground floor height in feet")

    # Optional front garden / compound space.
    garden: Optional[bool] = False


class Room(BaseModel):
    name: str

    x: int
    y: int
    width: int
    height: int
    area: int

    floor: int = 0

    door: Optional[str] = None
    windows: List[str] = Field(default_factory=list)

    # Rendering / architectural semantics.
    attached_to: Optional[str] = None
    access: str = "circulation"
    is_entry: bool = False

    # Stair sizing metadata (optional; useful to the frontend and future BIM output).
    stair_risers: Optional[int] = None
    stair_riser_height: Optional[float] = None
    stair_tread_depth: Optional[float] = None
    stair_run: Optional[float] = None


class LayoutOption(BaseModel):
    layout_id: str
    title: str
    description: str

    rooms: List[Room]

    built_up_area: int
    estimated_cost: int
    space_efficiency: int
    budget_fit: int
    overall_score: int

    plan_type: str

    plot_width: Optional[int] = None
    plot_length: Optional[int] = None
    front_setback: Optional[float] = None
    rear_setback: Optional[float] = None
    left_setback: Optional[float] = None
    right_setback: Optional[float] = None
    ground_floor_height: Optional[float] = None


class GenerateResponse(BaseModel):
    layouts: List[LayoutOption]


class ShortlistRequest(BaseModel):
    layout_id: str
    user_note: Optional[str] = None


class ShortlistRecord(BaseModel):
    id: int
    layout_id: str
    user_note: Optional[str] = None
    created_at: datetime