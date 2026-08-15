from typing import Any
from math import ceil

from models import LayoutOption, PlanRequest, Room, FloorRequest
from scorer import (
    calculate_budget_fit,
    calculate_overall_score,
    calculate_space_efficiency,
    estimate_cost,
)


# =========================================================
# ARCHITECTURAL CONSTANTS
# =========================================================

PARKING_AREAS = {
    "1 Car": 220,
    "2 Cars": 340,
}

MIN_ROOM_AREA = {
    "Living Room": 180,
    "Kitchen": 90,
    "Dining Room": 90,
    "Bedroom": 120,
    "Bathroom": 36,
    "Staircase": 72,
}

FLOOR_NAMES = {
    0: "Ground Floor",
    1: "First Floor",
    2: "Second Floor",
    3: "Third Floor",
}


PLAN_STYLES = [
    {
        "layout_id": "layout_1",
        "title": "Plan A — Balanced Family",
        "description": "Balanced family plan with a clear living entry, connected kitchen and dining, private bedrooms and practical circulation.",
    },
    {
        "layout_id": "layout_2",
        "title": "Plan B — Compact Modern",
        "description": "Compact modern plan with a central circulation spine, efficient service spaces and a separate parking approach.",
    },
    {
        "layout_id": "layout_3",
        "title": "Plan C — Spacious Courtyard",
        "description": "Spacious plan with a larger living zone, open compound/garden space and private bedroom-bathroom suites.",
    },
]


# =========================================================
# STAIR SIZING
# =========================================================

def apply_staircase_sizing(
    rooms: list[Room],
    floor_height_ft: float,
) -> list[Room]:
    """Attach practical residential stair dimensions to every stair room."""
    if not rooms:
        return rooms

    floor_height_inches = max(1.0, float(floor_height_ft) * 12.0)
    preferred_riser = 6.75
    risers = max(1, ceil(floor_height_inches / preferred_riser))
    actual_riser = round(floor_height_inches / risers, 2)
    tread = 10.5
    run = round(max(0, risers - 1) * tread / 12.0, 2)

    for stair in rooms:
        if "stair" not in stair.name.lower():
            continue
        stair.stair_risers = risers
        stair.stair_riser_height = actual_riser
        stair.stair_tread_depth = tread
        stair.stair_run = run

    return rooms


# =========================================================
# PUBLIC API
# =========================================================

def generate_floor_plan_options(
    request: PlanRequest,
) -> list[LayoutOption]:

    building_width = request.plot_width - request.left_setback - request.right_setback
    building_length = request.plot_length - request.front_setback - request.rear_setback

    if building_width < 18 or building_length < 24:
        raise ValueError(
            "The requested plot and setbacks leave too little buildable space. "
            "Please reduce setbacks or use a larger plot."
        )

    floors = request.floors

    if not floors:
        floors = [
            FloorRequest(
                bedrooms=request.bedrooms or 1,
                bathrooms=request.bathrooms or 1,
                parking=request.parking or "None",
                kitchen=True if request.kitchen is None else request.kitchen,
                living=True if request.living is None else request.living,
                dining=True if request.dining is None else request.dining,
                utility=False,
            )
        ]

    # Explicit setbacks, not an arbitrary percentage, define the buildable footprint.
    buildable_area = int(building_width * building_length)

    return [
        build_layout(
            request=request,
            floors=floors,
            plan=plan,
            buildable_area=buildable_area,
        )
        for plan in PLAN_STYLES
    ]


# =========================================================
# COMPLETE HOUSE
# =========================================================

def build_layout(
    request: PlanRequest,
    floors: list[FloorRequest],
    plan: dict[str, Any],
    buildable_area: int,
) -> LayoutOption:

    all_rooms: list[Room] = []

    for floor_number, floor_request in enumerate(floors):

        rooms = layout_floor(
            request=request,
            floor_request=floor_request,
            floor_number=floor_number,
            floor_count=len(floors),
            layout_id=plan["layout_id"],
        )

        rooms = apply_staircase_sizing(
            rooms,
            request.ground_floor_height,
        )

        rooms = add_architectural_semantics(
            rooms=rooms,
            plot_width=request.plot_width,
            plot_length=request.plot_length,
            floor_number=floor_number,
            floor_count=len(floors),
        )

        if not validate_floor_layout(
            rooms,
            request.plot_width,
            request.plot_length,
            require_stair=len(floors) > 1,
            require_parking=(
                floor_number == 0
                and floor_request.parking != "None"
            ),
            front_setback=request.front_setback,
            rear_setback=request.rear_setback,
            left_setback=request.left_setback,
            right_setback=request.right_setback,
        ):
            raise ValueError(
                f"{plan['title']} could not satisfy the requested rooms, setbacks and circulation " 
                f"on {FLOOR_NAMES.get(floor_number, f'Floor {floor_number}')}. "
                "Try a larger plot, smaller setbacks, or fewer rooms."
            )

        all_rooms.extend(rooms)

    built_up_area = sum(room.area for room in all_rooms)
    usable_area = sum(
        room.area
        for room in all_rooms
        if room.name not in {"Parking", "Staircase"}
    )

    estimated_cost = estimate_cost(built_up_area)

    budget_fit = calculate_budget_fit(
        estimated_cost,
        request.budget,
    )

    space_efficiency = calculate_space_efficiency(
        usable_area,
        built_up_area,
    )

    overall_score = calculate_overall_score(
        space_efficiency,
        budget_fit,
    )

    floor_summary = []
    for index, floor in enumerate(floors):
        floor_summary.append(
            f"{FLOOR_NAMES.get(index, f'Floor {index}')}: "
            f"{floor.bedrooms} bedroom(s), "
            f"{floor.bathrooms} bathroom(s)"
        )

    description = (
        plan["description"]
        + " "
        + " | ".join(floor_summary)
    )

    return LayoutOption(
        layout_id=plan["layout_id"],
        title=plan["title"],
        description=description,
        rooms=all_rooms,
        built_up_area=built_up_area,
        estimated_cost=estimated_cost,
        space_efficiency=space_efficiency,
        budget_fit=budget_fit,
        overall_score=overall_score,
        plan_type=plan["title"],
        plot_width=request.plot_width,
        plot_length=request.plot_length,
        front_setback=request.front_setback,
        rear_setback=request.rear_setback,
        left_setback=request.left_setback,
        right_setback=request.right_setback,
        ground_floor_height=request.ground_floor_height,
    )


# =========================================================
# ROOM FACTORY
# =========================================================

def room(
    name: str,
    x: int,
    y: int,
    width: int,
    height: int,
    floor: int,
    attached_to: str | None = None,
    access: str = "circulation",
) -> Room:

    width = max(4, int(width))
    height = max(4, int(height))

    return Room(
        name=name,
        x=int(x),
        y=int(y),
        width=width,
        height=height,
        area=width * height,
        floor=floor,
        attached_to=attached_to,
        access=access,
    )


def safe_width(total: int, parts: list[int]) -> list[int]:
    """Return widths that add exactly to total."""
    parts = [max(1, int(value)) for value in parts]
    current = sum(parts)

    if current == total:
        return parts

    if current < total:
        parts[-1] += total - current
        return parts

    overflow = current - total

    for index in range(len(parts) - 1, -1, -1):
        reducible = max(0, parts[index] - 4)
        reduction = min(reducible, overflow)
        parts[index] -= reduction
        overflow -= reduction

        if overflow == 0:
            break

    return parts


# =========================================================
# FLOOR TEMPLATE
# =========================================================

def service_zone_rooms(
    floor_request: FloorRequest,
    x: int,
    y: int,
    width: int,
    height: int,
    floor: int,
) -> list[Room]:
    """Place kitchen, dining and utility as a connected service stack."""
    requested = []
    if floor_request.kitchen:
        requested.append("Kitchen")
    if floor_request.dining:
        requested.append("Dining Room")
    if floor_request.utility:
        requested.append("Utility")

    if not requested:
        return []

    # Equal-height stack keeps all service rooms directly connected.
    count = len(requested)
    heights = [height // count] * count
    heights[-1] += height - sum(heights)

    result = []
    current_y = y
    for index, name in enumerate(requested):
        room_height = max(4, heights[index])
        result.append(
            room(
                name,
                x,
                current_y,
                max(4, width),
                room_height,
                floor,
                access="circulation",
            )
        )
        current_y += room_height

    return result


def layout_floor(
    request: PlanRequest,
    floor_request: FloorRequest,
    floor_number: int,
    floor_count: int,
    layout_id: str,
) -> list[Room]:

    # -----------------------------------------------------
    # Site setbacks supplied by the user.
    # y=0 is the road/front side.
    # -----------------------------------------------------

    front_setback = int(round(request.front_setback))
    rear_setback = int(round(request.rear_setback))
    left_setback = int(round(request.left_setback))
    right_setback = int(round(request.right_setback))

    house_width = request.plot_width - left_setback - right_setback
    house_height = request.plot_length - front_setback - rear_setback

    if house_width < 18 or house_height < 24:
        return []

    x0 = left_setback
    y0 = front_setback

    rooms: list[Room] = []

    # -----------------------------------------------------
    # Ground floor
    # -----------------------------------------------------

    if floor_number == 0:
        return layout_ground_floor(
            floor_request=floor_request,
            floor=0,
            layout_id=layout_id,
            x0=x0,
            y0=y0,
            width=house_width,
            height=house_height,
            floor_count=floor_count,
        )

    # -----------------------------------------------------
    # Upper floors
    # -----------------------------------------------------

    return layout_upper_floor(
        floor_request=floor_request,
        floor=floor_number,
        layout_id=layout_id,
        x0=x0,
        y0=y0,
        width=house_width,
        height=house_height,
        floor_count=floor_count,
    )


# =========================================================
# GROUND FLOOR
# =========================================================

def layout_ground_floor(
    floor_request: FloorRequest,
    floor: int,
    layout_id: str,
    x0: int,
    y0: int,
    width: int,
    height: int,
    floor_count: int,
) -> list[Room]:

    rooms: list[Room] = []

    public_h = max(
        15,
        int(height * 0.42),
    )

    private_y = y0 + public_h
    private_h = max(
        14,
        height - public_h,
    )

    # ------------------------------
    # PUBLIC / SERVICE ZONE
    # ------------------------------

    has_parking = floor_request.parking != "None"
    parking_w = 0

    if has_parking:
        parking_w = max(
            8,
            min(
                int(width * 0.20),
                14 if floor_request.parking == "1 Car" else 18,
            ),
        )

    usable_public_width = max(12, width - parking_w)

    if layout_id == "layout_1":
        stair_w = max(8, int(usable_public_width * 0.16)) if floor_count > 1 else 0
        living_w = max(8, usable_public_width - stair_w - 8)
        service_w = max(8, usable_public_width - living_w - stair_w)
        living_x = x0 + parking_w
        service_x = living_x + living_w + stair_w

    elif layout_id == "layout_2":
        stair_w = max(8, int(usable_public_width * 0.16)) if floor_count > 1 else 0
        service_w = max(8, int((usable_public_width - stair_w) * 0.42))
        living_w = max(8, usable_public_width - stair_w - service_w)
        service_x = x0 + parking_w
        living_x = service_x + service_w

    else:
        stair_w = max(8, int(usable_public_width * 0.13)) if floor_count > 1 else 0
        living_w = max(8, usable_public_width - stair_w - 8)
        service_w = max(8, usable_public_width - living_w - stair_w)
        living_x = x0 + stair_w
        service_x = living_x + living_w

    if has_parking:
        parking_x = (
            x0 + width - parking_w
            if layout_id == "layout_3"
            else x0
        )
        rooms.append(
            room(
                "Parking",
                parking_x,
                y0,
                parking_w,
                public_h,
                floor,
                access="external",
            )
        )

    if floor_request.living:
        rooms.append(
            room(
                "Living Room",
                living_x,
                y0,
                living_w,
                public_h,
                floor,
                access="entry",
            )
        )

    if floor_count > 1:
        stair_x = (
            x0 if layout_id == "layout_3"
            else (service_x - stair_w if layout_id == "layout_1" else x0 + width - stair_w)
        )
        rooms.append(
            room(
                "Staircase",
                stair_x,
                y0,
                stair_w,
                public_h,
                floor,
                access="circulation",
            )
        )

    rooms.extend(
        service_zone_rooms(
            floor_request,
            service_x,
            y0,
            service_w,
            public_h,
            floor,
        )
    )

    # ------------------------------
    # PRIVATE ZONE
    # ------------------------------

    bedrooms = [
        f"Bedroom {i}"
        for i in range(1, floor_request.bedrooms + 1)
    ]

    bathrooms = [
        f"Bathroom {i}"
        for i in range(1, floor_request.bathrooms + 1)
    ]

    rooms.extend(
        place_private_zone(
            bedrooms=bedrooms,
            bathrooms=bathrooms,
            x=x0,
            y=private_y,
            width=width,
            height=private_h,
            floor=floor,
            layout_id=layout_id,
        )
    )

    return rooms


# =========================================================
# UPPER FLOORS
# =========================================================

def layout_upper_floor(
    floor_request: FloorRequest,
    floor: int,
    layout_id: str,
    x0: int,
    y0: int,
    width: int,
    height: int,
    floor_count: int,
) -> list[Room]:

    rooms: list[Room] = []

    public_h = max(13, int(height * 0.30))

    if layout_id == "layout_1":
        stair_w = max(8, int(width * 0.15))
        stair_x = x0 + int(width * 0.53)
        service_x = stair_x + stair_w
        service_w = max(8, x0 + width - service_x)
        living_x = x0
        living_w = max(8, stair_x - x0)

    elif layout_id == "layout_2":
        stair_w = max(8, int(width * 0.16))
        stair_x = x0 + width - stair_w
        service_x = x0
        service_w = max(8, int((width - stair_w) * 0.42))
        living_x = service_x + service_w
        living_w = max(8, stair_x - living_x)

    else:
        stair_w = max(8, int(width * 0.16))
        stair_x = x0
        living_x = stair_x + stair_w
        living_w = max(8, int(width * 0.52))
        service_x = living_x + living_w
        service_w = max(8, x0 + width - service_x)

    rooms.append(
        room(
            "Staircase",
            stair_x,
            y0,
            stair_w,
            public_h,
            floor,
            access="circulation",
        )
    )

    if floor_request.living:
        rooms.append(
            room(
                "Living Room",
                living_x,
                y0,
                living_w,
                public_h,
                floor,
                access="circulation",
            )
        )

    rooms.extend(
        service_zone_rooms(
            floor_request,
            service_x,
            y0,
            service_w,
            public_h,
            floor,
        )
    )

    private_y = y0 + public_h
    private_h = max(
        15,
        height - public_h,
    )

    rooms.extend(
        place_private_zone(
            bedrooms=[
                f"Bedroom {i}"
                for i in range(1, floor_request.bedrooms + 1)
            ],
            bathrooms=[
                f"Bathroom {i}"
                for i in range(1, floor_request.bathrooms + 1)
            ],
            x=x0,
            y=private_y,
            width=width,
            height=private_h,
            floor=floor,
            layout_id=layout_id,
        )
    )

    return rooms


# =========================================================
# PRIVATE BEDROOM / BATHROOM ARRANGEMENT
# =========================================================

def place_private_zone(
    bedrooms: list[str],
    bathrooms: list[str],
    x: int,
    y: int,
    width: int,
    height: int,
    floor: int,
    layout_id: str,
) -> list[Room]:

    if not bedrooms and not bathrooms:
        return []

    result: list[Room] = []

    # A common bathroom is kept in a circulation strip, never inside a bedroom.
    # This also guarantees the single-bathroom case is genuinely common.
    common_bathrooms = []
    attached_bathrooms = []

    if bathrooms:
        attached_count = min(len(bedrooms), len(bathrooms))
        attached_bathrooms = bathrooms[:attached_count]
        common_bathrooms = bathrooms[attached_count:]

        # Exactly one bathroom for any number of bedrooms is common.
        if len(bathrooms) == 1 and bedrooms:
            attached_bathrooms = []
            common_bathrooms = bathrooms

    common_h = 0
    if common_bathrooms:
        common_h = min(9, max(7, int(height * 0.22)))

        count = len(common_bathrooms)
        common_widths = [width // count] * count
        common_widths[-1] += width - sum(common_widths)

        current_x = x
        for index, bath_name in enumerate(common_bathrooms):
            bw = max(7, common_widths[index])
            result.append(
                room(
                    bath_name,
                    current_x,
                    y,
                    bw,
                    common_h,
                    floor,
                    access="circulation",
                )
            )
            current_x += bw

    bedroom_y = y + common_h
    bedroom_height = max(8, height - common_h)

    if not bedrooms:
        # Bathroom-only floor: keep them in the circulation strip.
        if not common_bathrooms:
            count = len(bathrooms)
            bw = max(7, width // max(1, count))
            for index, bath_name in enumerate(bathrooms):
                result.append(
                    room(
                        bath_name,
                        x + index * bw,
                        y,
                        bw,
                        min(9, height),
                        floor,
                        access="circulation",
                    )
                )
        return result

    # Use two columns for 3+ bedrooms; this creates a readable residential plan.
    cols = 2 if len(bedrooms) >= 3 else len(bedrooms)
    rows = ceil(len(bedrooms) / cols)
    cell_w = width // cols
    cell_h = bedroom_height // rows

    for index, bedroom_name in enumerate(bedrooms):
        r = index // cols
        c = index % cols

        cell_x = x + c * cell_w
        cell_y = bedroom_y + r * cell_h

        current_w = (
            cell_w if c < cols - 1 else width - c * cell_w
        )
        current_h = (
            cell_h
            if r < rows - 1
            else y + height - cell_y
        )

        bath_name = attached_bathrooms[index] if index < len(attached_bathrooms) else None
        bath_w = 0
        if bath_name:
            bath_w = min(9, max(7, int(current_w * 0.28)))
            if current_w - bath_w < 10:
                bath_w = max(6, current_w - 10)

        bedroom_w = max(10, current_w - bath_w)

        result.append(
            room(
                bedroom_name,
                cell_x,
                cell_y,
                bedroom_w,
                current_h,
                floor,
                access="circulation",
            )
        )

        if bath_name:
            result.append(
                room(
                    bath_name,
                    cell_x + bedroom_w,
                    cell_y,
                    current_w - bedroom_w,
                    current_h,
                    floor,
                    attached_to=bedroom_name,
                    access="attached",
                )
            )

    return result


# =========================================================
# DOORS / WINDOWS / ENTRY
# =========================================================

def add_architectural_semantics(
    rooms: list[Room],
    plot_width: int,
    plot_length: int,
    floor_number: int,
    floor_count: int,
) -> list[Room]:

    if not rooms:
        return rooms

    house_min_x = min(room.x for room in rooms)
    house_min_y = min(room.y for room in rooms)
    house_max_x = max(
        room.x + room.width
        for room in rooms
    )
    house_max_y = max(
        room.y + room.height
        for room in rooms
    )

    def touches(
        a: Room,
        b: Room,
        side: str,
    ) -> bool:

        overlap = (
            min(a.y + a.height, b.y + b.height)
            - max(a.y, b.y)
            if side in {"left", "right"}
            else
            min(a.x + a.width, b.x + b.width)
            - max(a.x, b.x)
        )

        if overlap <= 2:
            return False

        if side == "left":
            return b.x + b.width == a.x
        if side == "right":
            return a.x + a.width == b.x
        if side == "top":
            return b.y + b.height == a.y
        return a.y + a.height == b.y

    def has_neighbor(
        current: Room,
        side: str,
    ) -> bool:
        return any(
            other is not current
            and touches(current, other, side)
            for other in rooms
        )

    def external_sides(current: Room) -> list[str]:
        result = []

        if current.x == house_min_x:
            result.append("left")
        if current.x + current.width == house_max_x:
            result.append("right")
        if current.y == house_min_y:
            result.append("top")
        if current.y + current.height == house_max_y:
            result.append("bottom")

        return result

    def choose_door(
        current: Room,
        preferred: list[str],
    ) -> str:
        # Prefer an interior side if one exists.
        for side in preferred:
            if has_neighbor(current, side):
                return side

        ext = external_sides(current)
        if ext:
            return ext[0]

        return preferred[0]

    for current in rooms:

        name = current.name.lower()

        # -------------------------------------------------
        # Parking: external access only.
        # -------------------------------------------------

        if name == "parking":
            current.door = "bottom"
            current.windows = []
            current.access = "external"
            continue

        # -------------------------------------------------
        # Staircase: consistent vertical circulation.
        # -------------------------------------------------

        if "stair" in name:
            current.door = choose_door(
                current,
                ["bottom", "top", "left", "right"],
            )
            current.windows = []
            continue

        # -------------------------------------------------
        # Main living entry is the only front entry.
        # -------------------------------------------------

        if name == "living room":
            if floor_number == 0:
                current.door = "bottom"
                current.is_entry = True
            else:
                current.door = choose_door(
                    current,
                    ["top", "bottom", "left", "right"],
                )

            current.windows = external_sides(current)[:2]
            continue

        # -------------------------------------------------
        # Kitchen and dining are connected.
        # -------------------------------------------------

        if name == "kitchen":
            current.door = choose_door(
                current,
                ["bottom", "left", "right", "top"],
            )
            current.windows = external_sides(current)[:2]
            continue

        if name == "dining room":
            current.door = choose_door(
                current,
                ["top", "left", "right", "bottom"],
            )
            current.windows = external_sides(current)[:2]
            continue

        # -------------------------------------------------
        # Attached bathroom opens toward its bedroom.
        # -------------------------------------------------

        if "bathroom" in name:
            if current.attached_to:
                bedroom = next(
                    (
                        other
                        for other in rooms
                        if other.name == current.attached_to
                    ),
                    None,
                )

                if bedroom and bedroom.x + bedroom.width == current.x:
                    current.door = "left"
                elif bedroom and current.x + current.width == bedroom.x:
                    current.door = "right"
                elif bedroom and bedroom.y + bedroom.height == current.y:
                    current.door = "top"
                elif bedroom and current.y + current.height == bedroom.y:
                    current.door = "bottom"
                else:
                    current.door = "left"

                current.windows = external_sides(current)[:1]
                current.access = "attached"

            else:
                # Shared bathroom: prefer an external wall or a side
                # that does not directly open into a bedroom.
                candidate_sides = external_sides(current)

                for side in ["top", "bottom", "left", "right"]:
                    if side not in candidate_sides:
                        candidate_sides.append(side)

                chosen = "top"

                for side in candidate_sides:
                    neighbors = [
                        other
                        for other in rooms
                        if other is not current
                        and touches(current, other, side)
                    ]

                    if not neighbors:
                        chosen = side
                        break

                    if not all(
                        other.name.lower().startswith("bedroom")
                        for other in neighbors
                    ):
                        chosen = side
                        break

                current.door = chosen
                current.windows = external_sides(current)[:1]
                current.access = "circulation"

            continue

        # -------------------------------------------------
        # Bedrooms open into circulation, NEVER into their
        # attached bathroom.
        # -------------------------------------------------

        if "bedroom" in name:
            attached_bath = next(
                (
                    other
                    for other in rooms
                    if other.attached_to == current.name
                ),
                None,
            )

            forbidden_sides: set[str] = set()

            if attached_bath:
                if attached_bath.x + attached_bath.width == current.x:
                    forbidden_sides.add("left")
                elif current.x + current.width == attached_bath.x:
                    forbidden_sides.add("right")
                elif attached_bath.y + attached_bath.height == current.y:
                    forbidden_sides.add("top")
                elif current.y + current.height == attached_bath.y:
                    forbidden_sides.add("bottom")

            preferred_bedroom_sides = [
                side
                for side in ["top", "bottom", "left", "right"]
                if side not in forbidden_sides
            ]

            # Never fall back to an external side if it would make the
            # bedroom door face another bedroom/bathroom wall.
            def side_has_bathroom(side: str) -> bool:
                return any(
                    other is not current
                    and "bathroom" in other.name.lower()
                    and touches(current, other, side)
                    for other in rooms
                )

            current.door = next(
                (
                    side
                    for side in preferred_bedroom_sides
                    if not side_has_bathroom(side)
                    and has_neighbor(current, side)
                ),
                next(
                    (
                        side
                        for side in preferred_bedroom_sides
                        if not side_has_bathroom(side)
                    ),
                    "top",
                ),
            )

            current.windows = external_sides(current)[:2]
            continue

        current.door = choose_door(
            current,
            ["bottom", "left", "right", "top"],
        )
        current.windows = external_sides(current)[:1]

    return rooms


# =========================================================
# VALIDATION
# =========================================================

def validate_floor_layout(
    rooms: list[Room],
    plot_width: int,
    plot_length: int,
    require_stair: bool,
    require_parking: bool,
    front_setback: float = 0,
    rear_setback: float = 0,
    left_setback: float = 0,
    right_setback: float = 0,
) -> bool:

    if not rooms:
        return False

    min_x = left_setback
    min_y = front_setback
    max_x = plot_width - right_setback
    max_y = plot_length - rear_setback

    for current in rooms:
        if current.x < min_x or current.y < min_y:
            return False
        if current.x + current.width > max_x:
            return False
        if current.y + current.height > max_y:
            return False
        if current.width < 4 or current.height < 4:
            return False

    # No overlapping room geometry.
    for index, current in enumerate(rooms):
        for other in rooms[index + 1:]:
            overlap_x = min(
                current.x + current.width,
                other.x + other.width,
            ) - max(current.x, other.x)
            overlap_y = min(
                current.y + current.height,
                other.y + other.height,
            ) - max(current.y, other.y)

            if overlap_x > 0 and overlap_y > 0:
                return False

    if require_stair and not any("stair" in r.name.lower() for r in rooms):
        return False

    if require_parking and not any(
        r.name.lower() == "parking" for r in rooms
    ):
        return False

    def touches(a: Room, b: Room) -> bool:
        horizontal = (
            a.x + a.width == b.x or b.x + b.width == a.x
        ) and (
            min(a.y + a.height, b.y + b.height)
            - max(a.y, b.y) > 1
        )
        vertical = (
            a.y + a.height == b.y or b.y + b.height == a.y
        ) and (
            min(a.x + a.width, b.x + b.width)
            - max(a.x, b.x) > 1
        )
        return horizontal or vertical

    kitchen = next((r for r in rooms if r.name == "Kitchen"), None)
    dining = next((r for r in rooms if r.name == "Dining Room"), None)
    utility = next((r for r in rooms if r.name == "Utility"), None)

    # Kitchen, dining and utility should form one connected service/public zone.
    service_rooms = [
        room for room in (kitchen, dining, utility)
        if room is not None
    ]
    if len(service_rooms) >= 2:
        connected = {service_rooms[0].name}
        changed = True
        while changed:
            changed = False
            for current in service_rooms:
                if current.name not in connected:
                    continue
                for other in service_rooms:
                    if other.name not in connected and touches(current, other):
                        connected.add(other.name)
                        changed = True
        if len(connected) != len(service_rooms):
            return False

    bedrooms = [
        r for r in rooms
        if r.name.lower().startswith("bedroom")
    ]
    bathrooms = [
        r for r in rooms
        if r.name.lower().startswith("bathroom")
    ]

    # Exact bathroom count is mandatory.
    # If there is one bathroom, it must be common.
    if len(bathrooms) == 1 and bedrooms:
        if bathrooms[0].attached_to is not None:
            return False

    # Equal bedroom/bathroom count means every bedroom must have an attached bath.
    if bedrooms and len(bathrooms) == len(bedrooms) and len(bathrooms) > 1:
        attached = {
            r.attached_to for r in bathrooms if r.attached_to
        }
        if attached != {r.name for r in bedrooms}:
            return False

    # If bathrooms exceed bedrooms, attach one to each bedroom and keep extras common.
    if bedrooms and len(bathrooms) > len(bedrooms):
        attached = {
            r.attached_to for r in bathrooms if r.attached_to
        }
        if attached != {r.name for r in bedrooms}:
            return False

    # Attached bathrooms must physically touch their assigned bedroom.
    for bathroom in bathrooms:
        if bathroom.attached_to:
            bedroom = next(
                (r for r in bedrooms if r.name == bathroom.attached_to),
                None,
            )
            if bedroom is None or not touches(bathroom, bedroom):
                return False

    # Common bathrooms must not be fully enclosed by a bedroom.
    for bathroom in bathrooms:
        if bathroom.attached_to is None:
            bedroom_neighbors = [
                r for r in bedrooms if touches(bathroom, r)
            ]
            if bedroom_neighbors and len(bedroom_neighbors) == 1:
                # A single-bedroom boundary contact is still okay only when
                # the bathroom has another non-bedroom neighbor/open edge.
                other_neighbors = [
                    r for r in rooms
                    if r is not bathroom
                    and r not in bedroom_neighbors
                    and touches(bathroom, r)
                ]
                if not other_neighbors:
                    # It can still be a circulation-edge room if it touches
                    # the external boundary.
                    on_edge = (
                        bathroom.x == min_x
                        or bathroom.y == min_y
                        or bathroom.x + bathroom.width == max_x
                        or bathroom.y + bathroom.height == max_y
                    )
                    if not on_edge:
                        return False

    return True


