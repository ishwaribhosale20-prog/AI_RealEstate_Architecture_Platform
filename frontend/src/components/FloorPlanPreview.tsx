import { useId } from 'react'

type Room = {
  name: string
  x: number
  y: number
  width: number
  height: number
  area?: number
  floor?: number
  door?: 'top' | 'bottom' | 'left' | 'right'
  windows?: Array<'top' | 'bottom' | 'left' | 'right'>
  attached_to?: string | null
  access?: string
  is_entry?: boolean
  stair_risers?: number | null
  stair_riser_height?: number | null
  stair_tread_depth?: number | null
  stair_run?: number | null
}

const WALL = '#111111'
const DETAIL = '#333333'
const FURNITURE = '#777777'
const LIGHT = '#999999'
const PAPER = '#ffffff'

/* =========================================================
   HELPERS
   ========================================================= */

function roomName(room: Room) {
  return room.name.toLowerCase()
}

function isBedroom(room: Room) {
  return roomName(room).includes('bedroom')
}

function isBathroom(room: Room) {
  return roomName(room).includes('bathroom')
}

function isKitchen(room: Room) {
  return roomName(room).includes('kitchen')
}

function isDining(room: Room) {
  return roomName(room).includes('dining')
}

function isUtility(room: Room) {
  return roomName(room).includes('utility')
}

function isLiving(room: Room) {
  return roomName(room).includes('living')
}

function isParking(room: Room) {
  return roomName(room) === 'parking'
}

function isStair(room: Room) {
  return roomName(room).includes('stair')
}

function isKitchenDiningPair(a: Room, b: Room) {
  return (
    (isKitchen(a) && isDining(b)) ||
    (isDining(a) && isKitchen(b))
  )
}

type WallSegment = {
  x1: number
  y1: number
  x2: number
  y2: number
  kind: 'external' | 'internal' | 'open'
}

function segmentKey(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  const pts = [
    [Math.round(x1 * 100), Math.round(y1 * 100)],
    [Math.round(x2 * 100), Math.round(y2 * 100)],
  ].sort((a, b) => a[0] - b[0] || a[1] - b[1])

  return `${pts[0][0]},${pts[0][1]}-${pts[1][0]},${pts[1][1]}`
}

function getSideEdge(
  room: Room,
  side: 'top' | 'bottom' | 'left' | 'right',
) {
  const { x, y, width, height } = room

  if (side === 'top') {
    return { x1: x, y1: y, x2: x + width, y2: y }
  }

  if (side === 'bottom') {
    return {
      x1: x,
      y1: y + height,
      x2: x + width,
      y2: y + height,
    }
  }

  if (side === 'left') {
    return { x1: x, y1: y, x2: x, y2: y + height }
  }

  return {
    x1: x + width,
    y1: y,
    x2: x + width,
    y2: y + height,
  }
}

function findNeighbor(
  room: Room,
  side: 'top' | 'bottom' | 'left' | 'right',
  rooms: Room[],
) {
  for (const other of rooms) {
    if (other === room) {
      continue
    }

    if (
      side === 'right' &&
      room.x + room.width === other.x
    ) {
      const overlap =
        Math.min(
          room.y + room.height,
          other.y + other.height,
        ) - Math.max(room.y, other.y)

      if (overlap > 1) {
        return other
      }
    }

    if (
      side === 'left' &&
      room.x === other.x + other.width
    ) {
      const overlap =
        Math.min(
          room.y + room.height,
          other.y + other.height,
        ) - Math.max(room.y, other.y)

      if (overlap > 1) {
        return other
      }
    }

    if (
      side === 'bottom' &&
      room.y + room.height === other.y
    ) {
      const overlap =
        Math.min(
          room.x + room.width,
          other.x + other.width,
        ) - Math.max(room.x, other.x)

      if (overlap > 1) {
        return other
      }
    }

    if (
      side === 'top' &&
      room.y === other.y + other.height
    ) {
      const overlap =
        Math.min(
          room.x + room.width,
          other.x + other.width,
        ) - Math.max(room.x, other.x)

      if (overlap > 1) {
        return other
      }
    }
  }

  return null
}

function getSharedBoundary(
  a: Room,
  b: Room,
): { x1: number; y1: number; x2: number; y2: number } | null {
  if (a.y + a.height === b.y) {
    const xStart = Math.max(a.x, b.x)
    const xEnd = Math.min(
      a.x + a.width,
      b.x + b.width,
    )

    if (xEnd - xStart >= 1) {
      return {
        x1: xStart,
        y1: a.y + a.height,
        x2: xEnd,
        y2: a.y + a.height,
      }
    }
  }

  if (b.y + b.height === a.y) {
    const xStart = Math.max(a.x, b.x)
    const xEnd = Math.min(
      a.x + a.width,
      b.x + b.width,
    )

    if (xEnd - xStart >= 1) {
      return {
        x1: xStart,
        y1: b.y + b.height,
        x2: xEnd,
        y2: b.y + b.height,
      }
    }
  }

  if (a.x + a.width === b.x) {
    const yStart = Math.max(a.y, b.y)
    const yEnd = Math.min(
      a.y + a.height,
      b.y + b.height,
    )

    if (yEnd - yStart >= 1) {
      return {
        x1: a.x + a.width,
        y1: yStart,
        x2: a.x + a.width,
        y2: yEnd,
      }
    }
  }

  if (b.x + b.width === a.x) {
    const yStart = Math.max(a.y, b.y)
    const yEnd = Math.min(
      a.y + a.height,
      b.y + b.height,
    )

    if (yEnd - yStart >= 1) {
      return {
        x1: b.x + b.width,
        y1: yStart,
        x2: b.x + b.width,
        y2: yEnd,
      }
    }
  }

  return null
}

function computeWallSegments(
  rooms: Room[],
): WallSegment[] {
  const walls: WallSegment[] = []
  const sharedKeys = new Set<string>()

  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const boundary = getSharedBoundary(
        rooms[i],
        rooms[j],
      )

      if (!boundary) {
        continue
      }

      const key = segmentKey(
        boundary.x1,
        boundary.y1,
        boundary.x2,
        boundary.y2,
      )

      if (sharedKeys.has(key)) {
        continue
      }

      sharedKeys.add(key)

      walls.push({
        ...boundary,
        kind: isKitchenDiningPair(
          rooms[i],
          rooms[j],
        )
          ? 'open'
          : 'internal',
      })
    }
  }

  for (const room of rooms) {
    for (const side of [
      'top',
      'bottom',
      'left',
      'right',
    ] as const) {
      const edge = getSideEdge(
        room,
        side,
      )
      const key = segmentKey(
        edge.x1,
        edge.y1,
        edge.x2,
        edge.y2,
      )

      if (sharedKeys.has(key)) {
        continue
      }

      const neighbor = findNeighbor(
        room,
        side,
        rooms,
      )

      if (!neighbor) {
        walls.push({
          ...edge,
          kind: 'external',
        })
      }
    }
  }

  return walls
}

function WallLayer({
  rooms,
}: {
  rooms: Room[]
}) {
  const segments = computeWallSegments(
    rooms,
  )

  return (
    <g>
      {segments.map((segment, index) => {
        if (segment.kind === 'open') {
          return (
            <KitchenDiningPassThrough
              key={`open-${index}`}
              segment={segment}
            />
          )
        }

        return (
          <line
            key={`wall-${index}`}
            x1={segment.x1}
            y1={segment.y1}
            x2={segment.x2}
            y2={segment.y2}
            stroke={WALL}
            strokeWidth={
              segment.kind === 'external'
                ? 1.15
                : 0.48
            }
            strokeLinecap="square"
          />
        )
      })}
    </g>
  )
}

function KitchenDiningPassThrough({
  segment,
}: {
  segment: WallSegment
}) {
  const horizontal =
    segment.y1 === segment.y2
  const length = horizontal
    ? segment.x2 - segment.x1
    : segment.y2 - segment.y1
  const inset = Math.min(
    0.8,
    length * 0.08,
  )

  if (horizontal) {
    const y = segment.y1

    return (
      <g>
        <line
          x1={segment.x1 + inset}
          y1={y - 0.45}
          x2={segment.x2 - inset}
          y2={y - 0.45}
          stroke={DETAIL}
          strokeWidth={0.22}
        />

        <line
          x1={segment.x1 + inset}
          y1={y + 0.15}
          x2={segment.x2 - inset}
          y2={y + 0.15}
          stroke={FURNITURE}
          strokeWidth={0.12}
          strokeDasharray="0.45 0.35"
        />
      </g>
    )
  }

  const x = segment.x1

  return (
    <g>
      <line
        x1={x - 0.45}
        y1={segment.y1 + inset}
        x2={x - 0.45}
        y2={segment.y2 - inset}
        stroke={DETAIL}
        strokeWidth={0.22}
      />

      <line
        x1={x + 0.15}
        y1={segment.y1 + inset}
        x2={x + 0.15}
        y2={segment.y2 - inset}
        stroke={FURNITURE}
        strokeWidth={0.12}
        strokeDasharray="0.45 0.35"
      />
    </g>
  )
}

/* =========================================================
   ROOM LABEL
   ========================================================= */

function RoomLabel({ room }: { room: Room }) {
  const name = room.name.toUpperCase()

  /*
   * Labels are intentionally kept in the upper-left portion
   * of the room so furniture never gets overwritten.
   */

  let label = name

  if (name === 'LIVING ROOM') {
    label = 'LIVING'
  }

  if (name === 'DINING ROOM') {
    label = 'DINING'
  }

  if (name === 'BEDROOM 1') {
    label = 'BEDROOM 1'
  }

  if (name === 'BEDROOM 2') {
    label = 'BEDROOM 2'
  }

  if (name === 'BEDROOM 3') {
    label = 'BEDROOM 3'
  }

  if (name === 'BATHROOM 1') {
    label = 'BATHROOM 1'
  }

  if (name === 'BATHROOM 2') {
    label = 'BATHROOM 2'
  }

  if (name === 'BATHROOM 3') {
    label = 'BATHROOM 3'
  }

  if (isParking(room)) {
    return (
      <text
        x={room.x + 0.7}
        y={room.y + 1.5}
        fontSize={1.35}
        fontWeight={700}
        fill={WALL}
        textAnchor="start"
      >
        PARKING
      </text>
    )
  }

  if (isStair(room)) {
    return (
      <text
        x={room.x + room.width / 2}
        y={room.y + 1.5}
        fontSize={1.25}
        fontWeight={700}
        fill={WALL}
        textAnchor="middle"
      >
        STAIR
      </text>
    )
  }

  const small =
    room.width < 8 ||
    room.height < 7

  return (
    <text
      x={
        small
          ? room.x + room.width / 2
          : room.x + 0.8
      }
      y={
        small
          ? room.y + 1.6
          : room.y + 1.55
      }
      fontSize={
        small
          ? 1.05
          : 1.35
      }
      fontWeight={700}
      fill={WALL}
      textAnchor={
        small
          ? 'middle'
          : 'start'
      }
    >
      {label}
    </text>
  )
}

/* =========================================================
   ROOM DIMENSION
   ========================================================= */

function RoomDimension({ room }: { room: Room }) {
  if (
    room.width < 7 ||
    room.height < 6
  ) {
    return null
  }

  return (
    <text
      x={room.x + room.width - 0.7}
      y={room.y + room.height - 0.8}
      textAnchor="end"
      fontSize={0.85}
      fill={LIGHT}
    >
      {Math.round(room.width)}' × {Math.round(room.height)}'
    </text>
  )
}

/* =========================================================
   DOOR
   ========================================================= */

function Door({ room }: { room: Room }) {
  if (!room.door) return null

  /*
   * Main entry door is rendered separately
   * with exterior approach markings.
   */
  if (room.is_entry) {
    return null
  }

  const opening = Math.max(
    2.6,
    Math.min(
      4.2,
      Math.min(room.width, room.height) * 0.34,
    ),
  )

  const swing = opening

  if (room.door === 'bottom') {
    const x =
      room.x +
      room.width / 2 -
      opening / 2

    const y =
      room.y +
      room.height

    return (
      <g>
        {/* wall opening */}
        <line
          x1={x}
          y1={y}
          x2={x + opening}
          y2={y}
          stroke={PAPER}
          strokeWidth={1.15}
        />

        {/* door leaf */}
        <line
          x1={x}
          y1={y}
          x2={x}
          y2={y - swing}
          stroke={DETAIL}
          strokeWidth={0.25}
        />

        {/* swing */}
        <path
          d={`M ${x} ${y}
              A ${swing} ${swing}
              0 0 1
              ${x + swing} ${y}`}
          fill="none"
          stroke={DETAIL}
          strokeWidth={0.2}
        />
      </g>
    )
  }

  if (room.door === 'top') {
    const x =
      room.x +
      room.width / 2 -
      opening / 2

    const y = room.y

    return (
      <g>
        <line
          x1={x}
          y1={y}
          x2={x + opening}
          y2={y}
          stroke={PAPER}
          strokeWidth={1.15}
        />

        <line
          x1={x}
          y1={y}
          x2={x}
          y2={y + swing}
          stroke={DETAIL}
          strokeWidth={0.25}
        />

        <path
          d={`M ${x} ${y}
              A ${swing} ${swing}
              0 0 0
              ${x + swing} ${y}`}
          fill="none"
          stroke={DETAIL}
          strokeWidth={0.2}
        />
      </g>
    )
  }

  if (room.door === 'left') {
    const y =
      room.y +
      room.height / 2 -
      opening / 2

    const x = room.x

    return (
      <g>
        <line
          x1={x}
          y1={y}
          x2={x}
          y2={y + opening}
          stroke={PAPER}
          strokeWidth={1.15}
        />

        <line
          x1={x}
          y1={y}
          x2={x + swing}
          y2={y}
          stroke={DETAIL}
          strokeWidth={0.25}
        />

        <path
          d={`M ${x} ${y}
              A ${swing} ${swing}
              0 0 1
              ${x} ${y + swing}`}
          fill="none"
          stroke={DETAIL}
          strokeWidth={0.2}
        />
      </g>
    )
  }

  const y =
    room.y +
    room.height / 2 -
    opening / 2

  const x =
    room.x +
    room.width

  return (
    <g>
      <line
        x1={x}
        y1={y}
        x2={x}
        y2={y + opening}
        stroke={PAPER}
        strokeWidth={1.15}
      />

      <line
        x1={x}
        y1={y}
        x2={x - swing}
        y2={y}
        stroke={DETAIL}
        strokeWidth={0.25}
      />

      <path
        d={`M ${x} ${y}
            A ${swing} ${swing}
            0 0 0
            ${x} ${y + swing}`}
        fill="none"
        stroke={DETAIL}
        strokeWidth={0.2}
      />
    </g>
  )
}

/* =========================================================
   WINDOWS
   ========================================================= */

function Windows({ room }: { room: Room }) {
  if (!room.windows?.length) {
    return null
  }

  const horizontal =
    Math.min(
      4.5,
      room.width * 0.42,
    )

  const vertical =
    Math.min(
      4.5,
      room.height * 0.42,
    )

  return (
    <g>
      {room.windows.map(
        (side, index) => {
          if (side === 'top') {
            const x =
              room.x +
              room.width / 2 -
              horizontal / 2

            const y = room.y

            return (
              <g key={`top-${index}`}>
                <line
                  x1={x}
                  y1={y}
                  x2={x + horizontal}
                  y2={y}
                  stroke={PAPER}
                  strokeWidth={0.9}
                />

                <line
                  x1={x}
                  y1={y - 0.25}
                  x2={x + horizontal}
                  y2={y - 0.25}
                  stroke={DETAIL}
                  strokeWidth={0.16}
                />

                <line
                  x1={x}
                  y1={y + 0.25}
                  x2={x + horizontal}
                  y2={y + 0.25}
                  stroke={DETAIL}
                  strokeWidth={0.16}
                />
              </g>
            )
          }

          if (side === 'bottom') {
            const x =
              room.x +
              room.width / 2 -
              horizontal / 2

            const y =
              room.y +
              room.height

            return (
              <g key={`bottom-${index}`}>
                <line
                  x1={x}
                  y1={y}
                  x2={x + horizontal}
                  y2={y}
                  stroke={PAPER}
                  strokeWidth={0.9}
                />

                <line
                  x1={x}
                  y1={y - 0.25}
                  x2={x + horizontal}
                  y2={y - 0.25}
                  stroke={DETAIL}
                  strokeWidth={0.16}
                />

                <line
                  x1={x}
                  y1={y + 0.25}
                  x2={x + horizontal}
                  y2={y + 0.25}
                  stroke={DETAIL}
                  strokeWidth={0.16}
                />
              </g>
            )
          }

          if (side === 'left') {
            const y =
              room.y +
              room.height / 2 -
              vertical / 2

            const x = room.x

            return (
              <g key={`left-${index}`}>
                <line
                  x1={x}
                  y1={y}
                  x2={x}
                  y2={y + vertical}
                  stroke={PAPER}
                  strokeWidth={0.9}
                />

                <line
                  x1={x - 0.25}
                  y1={y}
                  x2={x - 0.25}
                  y2={y + vertical}
                  stroke={DETAIL}
                  strokeWidth={0.16}
                />

                <line
                  x1={x + 0.25}
                  y1={y}
                  x2={x + 0.25}
                  y2={y + vertical}
                  stroke={DETAIL}
                  strokeWidth={0.16}
                />
              </g>
            )
          }

          const y =
            room.y +
            room.height / 2 -
            vertical / 2

          const x =
            room.x +
            room.width

          return (
            <g key={`right-${index}`}>
              <line
                x1={x}
                y1={y}
                x2={x}
                y2={y + vertical}
                stroke={PAPER}
                strokeWidth={0.9}
              />

              <line
                x1={x - 0.25}
                y1={y}
                x2={x - 0.25}
                y2={y + vertical}
                stroke={DETAIL}
                strokeWidth={0.16}
              />

              <line
                x1={x + 0.25}
                y1={y}
                x2={x + 0.25}
                y2={y + vertical}
                stroke={DETAIL}
                strokeWidth={0.16}
              />
            </g>
          )
        },
      )}
    </g>
  )
}

/* =========================================================
   BEDROOM
   ========================================================= */

function BedroomFurniture({
  room,
}: {
  room: Room
}) {
  const bedWidth =
    Math.min(
      room.width * 0.48,
      6.2,
    )

  const bedHeight =
    Math.min(
      room.height * 0.30,
      4.5,
    )

  /*
   * IMPORTANT:
   * Bed is kept toward the lower/side part
   * of the room. Room name stays above it.
   */

  const bedX =
    room.x +
    room.width -
    bedWidth -
    1.0

  const bedY =
    room.y +
    room.height * 0.52

  return (
    <g
      fill="none"
      stroke={FURNITURE}
      strokeWidth={0.14}
    >
      {/* bed */}
      <rect
        x={bedX}
        y={bedY}
        width={bedWidth}
        height={bedHeight}
      />

      {/* mattress division */}
      <line
        x1={bedX}
        y1={bedY + bedHeight * 0.25}
        x2={bedX + bedWidth}
        y2={bedY + bedHeight * 0.25}
      />

      {/* pillows */}
      <rect
        x={bedX + 0.5}
        y={bedY + 0.4}
        width={bedWidth * 0.32}
        height={bedHeight * 0.16}
      />

      <rect
        x={
          bedX +
          bedWidth -
          bedWidth * 0.32 -
          0.5
        }
        y={bedY + 0.4}
        width={bedWidth * 0.32}
        height={bedHeight * 0.16}
      />

      {/* side table */}
      <rect
        x={bedX - 1.0}
        y={bedY + 0.5}
        width={0.7}
        height={0.9}
      />

      {/* wardrobe */}
      <rect
        x={room.x + 0.7}
        y={room.y + room.height - 2.1}
        width={Math.min(4.8, room.width * 0.38)}
        height={1.25}
      />

      <line
        x1={room.x + 0.7}
        y1={room.y + room.height - 2.1}
        x2={room.x + 0.7}
        y2={room.y + room.height - 0.85}
      />
    </g>
  )
}

/* =========================================================
   LIVING
   ========================================================= */

function LivingFurniture({
  room,
}: {
  room: Room
}) {
  const sofaWidth =
    Math.min(
      room.width * 0.52,
      8,
    )

  const sofaHeight =
    Math.min(
      room.height * 0.18,
      2.8,
    )

  const sofaX =
    room.x +
    1.0

  const sofaY =
    room.y +
    room.height * 0.60

  return (
    <g
      fill="none"
      stroke={FURNITURE}
      strokeWidth={0.14}
    >
      {/* sofa */}
      <rect
        x={sofaX}
        y={sofaY}
        width={sofaWidth}
        height={sofaHeight}
        rx={0.25}
      />

      <line
        x1={sofaX + sofaWidth / 3}
        y1={sofaY}
        x2={sofaX + sofaWidth / 3}
        y2={sofaY + sofaHeight}
      />

      <line
        x1={
          sofaX +
          (sofaWidth * 2) / 3
        }
        y1={sofaY}
        x2={
          sofaX +
          (sofaWidth * 2) / 3
        }
        y2={sofaY + sofaHeight}
      />

      {/* center table */}
      <rect
        x={
          room.x +
          room.width * 0.42
        }
        y={
          room.y +
          room.height * 0.43
        }
        width={room.width * 0.20}
        height={room.height * 0.10}
      />

      {/* TV unit */}
      <rect
        x={
          room.x +
          room.width * 0.28
        }
        y={room.y + 0.9}
        width={room.width * 0.44}
        height={0.65}
      />
    </g>
  )
}

/* =========================================================
   KITCHEN
   ========================================================= */

function KitchenFurniture({
  room,
}: {
  room: Room
}) {
  return (
    <g
      fill="none"
      stroke={FURNITURE}
      strokeWidth={0.14}
    >
      {/* counter */}
      <rect
        x={room.x + 0.65}
        y={room.y + 0.75}
        width={room.width - 1.3}
        height={1.25}
      />

      {/* counter division */}
      <line
        x1={
          room.x +
          room.width * 0.48
        }
        y1={room.y + 0.75}
        x2={
          room.x +
          room.width * 0.48
        }
        y2={room.y + 2}
      />

      {/* sink */}
      <rect
        x={
          room.x +
          room.width * 0.55
        }
        y={room.y + 1.0}
        width={1.25}
        height={0.7}
      />

      {/* hob */}
      <circle
        cx={
          room.x +
          room.width * 0.30
        }
        cy={room.y + 1.35}
        r={0.25}
      />

      <circle
        cx={
          room.x +
          room.width * 0.38
        }
        cy={room.y + 1.35}
        r={0.25}
      />

      {/* lower counter */}
      <rect
        x={room.x + 0.65}
        y={
          room.y +
          room.height -
          1.8
        }
        width={room.width * 0.58}
        height={1.05}
      />

      {/* refrigerator */}
      <rect
        x={
          room.x +
          room.width -
          2.0
        }
        y={
          room.y +
          room.height -
          3.0
        }
        width={1.3}
        height={1.8}
      />
    </g>
  )
}

/* =========================================================
   DINING
   ========================================================= */

function DiningFurniture({
  room,
}: {
  room: Room
}) {
  const tableWidth =
    Math.min(
      room.width * 0.42,
      5.5,
    )

  const tableHeight =
    Math.min(
      room.height * 0.18,
      2.2,
    )

  const x =
    room.x +
    room.width / 2 -
    tableWidth / 2

  const y =
    room.y +
    room.height / 2 -
    tableHeight / 2

  return (
    <g
      fill="none"
      stroke={FURNITURE}
      strokeWidth={0.14}
    >
      <rect
        x={x}
        y={y}
        width={tableWidth}
        height={tableHeight}
        rx={0.35}
      />

      {/* chairs */}
      <rect
        x={x + tableWidth * 0.12}
        y={y - 0.85}
        width={0.7}
        height={0.55}
      />

      <rect
        x={
          x +
          tableWidth -
          0.82
        }
        y={y - 0.85}
        width={0.7}
        height={0.55}
      />

      <rect
        x={x + tableWidth * 0.12}
        y={y + tableHeight + 0.3}
        width={0.7}
        height={0.55}
      />

      <rect
        x={
          x +
          tableWidth -
          0.82
        }
        y={y + tableHeight + 0.3}
        width={0.7}
        height={0.55}
      />
    </g>
  )
}

/* =========================================================
   BATHROOM
   ========================================================= */

function BathroomFurniture({
  room,
}: {
  room: Room
}) {
  return (
    <g
      fill="none"
      stroke={FURNITURE}
      strokeWidth={0.14}
    >
      {/* wash basin */}
      <rect
        x={room.x + 0.7}
        y={room.y + 0.8}
        width={1.5}
        height={0.8}
      />

      {/* WC */}
      <ellipse
        cx={
          room.x +
          room.width * 0.70
        }
        cy={
          room.y +
          room.height * 0.58
        }
        rx={0.65}
        ry={0.85}
      />

      {/* shower */}
      <rect
        x={
          room.x +
          room.width -
          2.0
        }
        y={
          room.y +
          room.height -
          2.0
        }
        width={1.25}
        height={1.2}
      />

      <circle
        cx={
          room.x +
          room.width -
          1.38
        }
        cy={
          room.y +
          room.height -
          1.4
        }
        r={0.18}
      />
    </g>
  )
}

/* =========================================================
   PARKING
   ========================================================= */

function ParkingFurniture({
  room,
}: {
  room: Room
}) {
  const carWidth =
    room.width * 0.62

  const carHeight =
    room.height * 0.58

  const x =
    room.x +
    room.width / 2 -
    carWidth / 2

  const y =
    room.y +
    room.height / 2 -
    carHeight / 2

  return (
    <g
      fill="none"
      stroke={FURNITURE}
      strokeWidth={0.14}
    >
      {/* car body */}
      <rect
        x={x}
        y={y}
        width={carWidth}
        height={carHeight}
        rx={0.7}
      />

      {/* windshield */}
      <path
        d={`M ${x + carWidth * 0.22}
            ${y + carHeight * 0.25}
            L ${x + carWidth * 0.78}
            ${y + carHeight * 0.25}
            L ${x + carWidth * 0.68}
            ${y + carHeight * 0.43}
            L ${x + carWidth * 0.32}
            ${y + carHeight * 0.43}
            Z`}
      />

      {/* wheels */}
      <circle
        cx={x + carWidth * 0.18}
        cy={y + carHeight * 0.78}
        r={0.35}
      />

      <circle
        cx={x + carWidth * 0.82}
        cy={y + carHeight * 0.78}
        r={0.35}
      />
    </g>
  )
}

/* =========================================================
   STAIRCASE
   ========================================================= */

function StaircaseFurniture({
  room,
}: {
  room: Room
}) {
  const inset = 0.7
  const steps = 10

  const usableHeight =
    Math.max(
      4,
      room.height -
        inset * 2,
    )

  const stepHeight =
    usableHeight / steps

  return (
    <g
      fill="none"
      stroke={FURNITURE}
      strokeWidth={0.15}
    >
      {/* stair boundary */}
      <rect
        x={room.x + inset}
        y={room.y + inset}
        width={
          Math.max(
            2,
            room.width -
              inset * 2,
          )
        }
        height={usableHeight}
      />

      {/* individual steps */}
      {Array.from({
        length: steps,
      }).map((_, index) => {
        const y =
          room.y +
          inset +
          index * stepHeight

        return (
          <line
            key={index}
            x1={room.x + inset}
            y1={y}
            x2={
              room.x +
              room.width -
              inset
            }
            y2={y}
          />
        )
      })}

      {/* UP arrow */}
      <line
        x1={
          room.x +
          room.width / 2
        }
        y1={
          room.y +
          room.height * 0.78
        }
        x2={
          room.x +
          room.width / 2
        }
        y2={
          room.y +
          room.height * 0.30
        }
        strokeWidth={0.28}
      />

      <path
        d={`M ${
          room.x +
          room.width / 2 -
          0.45
        }
        ${
          room.y +
          room.height * 0.38
        }
        L ${
          room.x +
          room.width / 2
        }
        ${
          room.y +
          room.height * 0.27
        }
        L ${
          room.x +
          room.width / 2 +
          0.45
        }
        ${
          room.y +
          room.height * 0.38
        }`}
        strokeWidth={0.28}
      />

      <text
        x={
          room.x +
          room.width / 2
        }
        y={
          room.y +
          room.height * 0.20
        }
        textAnchor="middle"
        fontSize={1.05}
        fill={DETAIL}
        stroke="none"
        fontWeight={600}
      >
        UP
      </text>
    </g>
  )
}

/* =========================================================
   FURNITURE DISPATCHER
   ========================================================= */

function Furniture({
  room,
}: {
  room: Room
}) {
  if (isBedroom(room)) {
    return <BedroomFurniture room={room} />
  }

  if (isLiving(room)) {
    return <LivingFurniture room={room} />
  }

  if (isKitchen(room)) {
    return <KitchenFurniture room={room} />
  }

  if (isDining(room)) {
    return <DiningFurniture room={room} />
  }

  if (isBathroom(room)) {
    return <BathroomFurniture room={room} />
  }

  if (isParking(room)) {
    return <ParkingFurniture room={room} />
  }

  if (isStair(room)) {
    return <StaircaseFurniture room={room} />
  }

  return null
}

/* =========================================================
   MAIN ENTRY
   ========================================================= */

function MainEntry({
  rooms,
}: {
  rooms: Room[]
}) {
  /*
   * Exactly ONE main entry.
   * Prefer API is_entry flag; fall back to Living Room.
   */

  const entryRoom =
    rooms.find(
      (room) => room.is_entry,
    ) ||
    rooms.find(
      (room) =>
        room.name === 'Living Room',
    )

  if (!entryRoom) {
    return null
  }

  const entrySide =
    entryRoom.door || 'bottom'

  const opening = Math.max(
    3.2,
    Math.min(
      4.5,
      Math.min(
        entryRoom.width,
        entryRoom.height,
      ) * 0.32,
    ),
  )

  const swing = opening

  if (entrySide === 'bottom') {
    const x =
      entryRoom.x +
      entryRoom.width / 2 -
      opening / 2

    const y =
      entryRoom.y +
      entryRoom.height

    return (
      <g>
        <line
          x1={x}
          y1={y}
          x2={x + opening}
          y2={y}
          stroke={PAPER}
          strokeWidth={1.35}
        />

        <line
          x1={x}
          y1={y}
          x2={x}
          y2={y - swing}
          stroke={DETAIL}
          strokeWidth={0.30}
        />

        <path
          d={`M ${x} ${y}
              A ${swing} ${swing}
              0 0 1
              ${x + swing} ${y}`}
          fill="none"
          stroke={DETAIL}
          strokeWidth={0.22}
        />

        <line
          x1={x + opening / 2}
          y1={y + 0.35}
          x2={x + opening / 2}
          y2={y + 1.35}
          stroke={DETAIL}
          strokeWidth={0.20}
        />

        <path
          d={`M ${x + opening / 2 - 0.35} ${y + 0.95}
              L ${x + opening / 2} ${y + 1.35}
              L ${x + opening / 2 + 0.35} ${y + 0.95}`}
          fill="none"
          stroke={DETAIL}
          strokeWidth={0.20}
        />
      </g>
    )
  }

  if (entrySide === 'top') {
    const x =
      entryRoom.x +
      entryRoom.width / 2 -
      opening / 2

    const y = entryRoom.y

    return (
      <g>
        <line
          x1={x}
          y1={y}
          x2={x + opening}
          y2={y}
          stroke={PAPER}
          strokeWidth={1.35}
        />

        <line
          x1={x}
          y1={y}
          x2={x}
          y2={y + swing}
          stroke={DETAIL}
          strokeWidth={0.30}
        />

        <path
          d={`M ${x} ${y}
              A ${swing} ${swing}
              0 0 0
              ${x + swing} ${y}`}
          fill="none"
          stroke={DETAIL}
          strokeWidth={0.22}
        />
      </g>
    )
  }

  if (entrySide === 'left') {
    const y =
      entryRoom.y +
      entryRoom.height / 2 -
      opening / 2

    const x = entryRoom.x

    return (
      <g>
        <line
          x1={x}
          y1={y}
          x2={x}
          y2={y + opening}
          stroke={PAPER}
          strokeWidth={1.35}
        />

        <line
          x1={x}
          y1={y}
          x2={x + swing}
          y2={y}
          stroke={DETAIL}
          strokeWidth={0.30}
        />

        <path
          d={`M ${x} ${y}
              A ${swing} ${swing}
              0 0 1
              ${x} ${y + swing}`}
          fill="none"
          stroke={DETAIL}
          strokeWidth={0.22}
        />
      </g>
    )
  }

  const y =
    entryRoom.y +
    entryRoom.height / 2 -
    opening / 2

  const x =
    entryRoom.x +
    entryRoom.width

  return (
    <g>
      <line
        x1={x}
        y1={y}
        x2={x}
        y2={y + opening}
        stroke={PAPER}
        strokeWidth={1.35}
      />

      <line
        x1={x}
        y1={y}
        x2={x - swing}
        y2={y}
        stroke={DETAIL}
        strokeWidth={0.30}
      />

      <path
        d={`M ${x} ${y}
            A ${swing} ${swing}
            0 0 0
            ${x} ${y + swing}`}
        fill="none"
        stroke={DETAIL}
        strokeWidth={0.22}
      />
    </g>
  )
}

/* =========================================================
   PARKING WALKWAY
   ========================================================= */

function ParkingWalkway({
  rooms,
}: {
  rooms: Room[]
}) {
  const parking =
    rooms.find(
      (room) =>
        room.name === 'Parking',
    )

  const entryRoom =
    rooms.find(
      (room) => room.is_entry,
    ) ||
    rooms.find(
      (room) =>
        room.name === 'Living Room',
    )

  if (!parking || !entryRoom) {
    return null
  }

  const entrySide =
    entryRoom.door || 'bottom'

  let endX = entryRoom.x + entryRoom.width / 2
  let endY = entryRoom.y + entryRoom.height

  if (entrySide === 'top') {
    endY = entryRoom.y
  } else if (entrySide === 'left') {
    endX = entryRoom.x
    endY = entryRoom.y + entryRoom.height / 2
  } else if (entrySide === 'right') {
    endX = entryRoom.x + entryRoom.width
    endY = entryRoom.y + entryRoom.height / 2
  }

  const startX =
    parking.x +
    parking.width / 2

  const startY =
    parking.y +
    parking.height

  return (
    <path
      d={`M ${startX} ${startY}
          L ${startX} ${startY + 2}
          L ${endX} ${startY + 2}
          L ${endX} ${endY}`}
      fill="none"
      stroke="#aaaaaa"
      strokeWidth={0.22}
      strokeDasharray="0.55 0.45"
    />
  )
}

/* =========================================================
   GARDEN / COMPOUND
   ========================================================= */

function SiteOpenSpace({
  rooms,
  plotWidth,
  plotLength,
  patternId,
}: {
  rooms: Room[]
  plotWidth: number
  plotLength: number
  patternId: string
}) {
  if (!rooms.length) {
    return null
  }

  const minX = Math.min(
    ...rooms.map(
      (room) => room.x,
    ),
  )

  const minY = Math.min(
    ...rooms.map(
      (room) => room.y,
    ),
  )

  const maxX = Math.max(
    ...rooms.map(
      (room) =>
        room.x +
        room.width,
    ),
  )

  const maxY = Math.max(
    ...rooms.map(
      (room) =>
        room.y +
        room.height,
    ),
  )

  const hasFrontGarden = minY > 3

  return (
    <g>
      {/* front garden / open compound */}
      {hasFrontGarden && (
        <g>
          <rect
            x={0}
            y={0}
            width={plotWidth}
            height={minY}
            fill={`url(#${patternId})`}
            stroke="none"
          />

          <rect
            x={0}
            y={0}
            width={plotWidth}
            height={minY}
            fill="none"
            stroke={LIGHT}
            strokeWidth={0.12}
            strokeDasharray="0.5 0.55"
          />

          <text
            x={plotWidth / 2}
            y={minY / 2 + 0.4}
            textAnchor="middle"
            fontSize={1.05}
            fill={LIGHT}
            fontWeight={600}
          >
            GARDEN
          </text>
        </g>
      )}

      <g
        fill="none"
        stroke="#aaaaaa"
        strokeWidth={0.12}
      >
        {/* front setback line */}
        {hasFrontGarden && (
          <line
            x1={0}
            y1={minY}
            x2={plotWidth}
            y2={minY}
            strokeDasharray="0.4 0.5"
          />
        )}

        {/* rear open space */}
        {maxY < plotLength - 1 && (
          <line
            x1={0}
            y1={maxY}
            x2={plotWidth}
            y2={maxY}
            strokeDasharray="0.4 0.5"
          />
        )}

        {/* side open spaces */}
        {minX > 2 && (
          <line
            x1={minX}
            y1={minY}
            x2={minX}
            y2={maxY}
            strokeDasharray="0.4 0.5"
          />
        )}

        {maxX < plotWidth - 2 && (
          <line
            x1={maxX}
            y1={minY}
            x2={maxX}
            y2={maxY}
            strokeDasharray="0.4 0.5"
          />
        )}
      </g>
    </g>
  )
}

/* =========================================================
   NORTH ARROW
   ========================================================= */

function NorthArrow({
  width,
}: {
  width: number
}) {
  const x = width - 3

  return (
    <g>
      <line
        x1={x}
        y1={2}
        x2={x}
        y2={6}
        stroke={WALL}
        strokeWidth={0.22}
      />

      <path
        d={`M ${x} 1
            L ${x - 0.45} 2.2
            L ${x + 0.45} 2.2
            Z`}
        fill={WALL}
      />

      <text
        x={x}
        y={7.5}
        textAnchor="middle"
        fontSize={1.2}
        fontWeight={700}
        fill={WALL}
      >
        N
      </text>
    </g>
  )
}

/* =========================================================
   DIMENSIONS
   ========================================================= */

function Dimensions({
  width,
  length,
}: {
  width: number
  length: number
}) {
  return (
    <g
      fill={DETAIL}
      stroke={DETAIL}
      strokeWidth={0.12}
    >
      {/* top dimension */}
      <line
        x1={0}
        y1={-1.8}
        x2={width}
        y2={-1.8}
      />

      <line
        x1={0}
        y1={-2.15}
        x2={0}
        y2={-1.45}
      />

      <line
        x1={width}
        y1={-2.15}
        x2={width}
        y2={-1.45}
      />

      <text
        x={width / 2}
        y={-2.1}
        textAnchor="middle"
        fontSize={1.1}
        stroke="none"
      >
        {width} ft
      </text>

      {/* right dimension */}
      <line
        x1={width + 1.8}
        y1={0}
        x2={width + 1.8}
        y2={length}
      />

      <line
        x1={width + 1.45}
        y1={0}
        x2={width + 2.15}
        y2={0}
      />

      <line
        x1={width + 1.45}
        y1={length}
        x2={width + 2.15}
        y2={length}
      />

      <text
        x={width + 2.15}
        y={length / 2}
        transform={`rotate(90 ${width + 2.15} ${length / 2})`}
        textAnchor="middle"
        fontSize={1.1}
        stroke="none"
      >
        {length} ft
      </text>
    </g>
  )
}

/* =========================================================
   MAIN COMPONENT
   ========================================================= */

export function FloorPlanPreview({
  rooms,
  plotWidth,
  plotLength,
  frontSetback = 0,
  rearSetback = 0,
  leftSetback = 0,
  rightSetback = 0,
  groundFloorHeight,
}: {
  rooms: Room[]
  plotWidth: number
  plotLength: number
  frontSetback?: number
  rearSetback?: number
  leftSetback?: number
  rightSetback?: number
  groundFloorHeight?: number
}) {
  const markerId =
    useId().replace(
      /:/g,
      '-',
    )

  const safeWidth =
    Math.max(
      plotWidth || 40,
      1,
    )

  const safeLength =
    Math.max(
      plotLength || 60,
      1,
    )

  const maxWidth = 920
  const maxHeight = 650

  const scale =
    Math.min(
      maxWidth / safeWidth,
      maxHeight / safeLength,
    )

  const svgWidth =
    safeWidth * scale

  const svgHeight =
    safeLength * scale

  const floors = Array.from(
    new Set(
      rooms.map(
        (room) =>
          room.floor ?? 0,
      ),
    ),
  ).sort(
    (a, b) => a - b,
  )

  const isGround =
    floors.length === 1 &&
    floors[0] === 0

  return (
    <div
      className="preview-box"
      style={{
        background: '#ffffff',
        border: '1px solid #d8d8d8',
      }}
    >
      <div
        className="floor-plan-canvas"
        style={{
          background: '#ffffff',
        }}
      >
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`-3 -4 ${
            safeWidth + 7
          } ${
            safeLength + 7
          }`}
          preserveAspectRatio="xMidYMid meet"
          className="floor-plan-svg"
          style={{
            background: '#ffffff',
          }}
        >
          <defs>
            <marker
              id={`north-${markerId}`}
              markerWidth="6"
              markerHeight="6"
              refX="3"
              refY="3"
              orient="auto"
            >
              <path
                d="M0,6 L3,0 L6,6 Z"
                fill={WALL}
              />
            </marker>

            <pattern
              id={`garden-${markerId}`}
              patternUnits="userSpaceOnUse"
              width="2.5"
              height="2.5"
            >
              <rect
                width="2.5"
                height="2.5"
                fill="#fafafa"
              />
              <path
                d="M0,2.5 L2.5,0"
                stroke="#dddddd"
                strokeWidth="0.08"
              />
              <circle
                cx="1.25"
                cy="1.25"
                r="0.12"
                fill="#e8e8e8"
              />
            </pattern>
          </defs>

          {/* =================================================
              WHITE ARCHITECTURAL PAPER
             ================================================= */}

          <rect
            x="-3"
            y="-4"
            width={safeWidth + 7}
            height={safeLength + 7}
            fill="#ffffff"
          />

          {/* =================================================
              SITE BOUNDARY
             ================================================= */}

          <rect
            x={0}
            y={0}
            width={safeWidth}
            height={safeLength}
            fill="white"
            stroke={WALL}
            strokeWidth={0.75}
          />

          {/* =================================================
              SETBACK / BUILDING FOOTPRINT
             ================================================= */}

          <rect
            x={leftSetback}
            y={frontSetback}
            width={Math.max(0, safeWidth - leftSetback - rightSetback)}
            height={Math.max(0, safeLength - frontSetback - rearSetback)}
            fill="none"
            stroke={DETAIL}
            strokeWidth={0.35}
            strokeDasharray="1 0.7"
          />

          <text
            x={safeWidth / 2}
            y={Math.max(1.8, frontSetback / 2)}
            textAnchor="middle"
            fontSize={1.05}
            fill={DETAIL}
            stroke="none"
          >
            FRONT SETBACK {frontSetback} ft
          </text>

          <text
            x={safeWidth / 2}
            y={safeLength - Math.max(1.8, rearSetback / 2)}
            textAnchor="middle"
            fontSize={1.05}
            fill={DETAIL}
            stroke="none"
          >
            REAR SETBACK {rearSetback} ft
          </text>

          <text
            x={Math.max(0.8, leftSetback / 2)}
            y={safeLength / 2}
            transform={`rotate(-90 ${Math.max(0.8, leftSetback / 2)} ${safeLength / 2})`}
            textAnchor="middle"
            fontSize={1.0}
            fill={DETAIL}
            stroke="none"
          >
            LEFT {leftSetback} ft
          </text>

          <text
            x={safeWidth - Math.max(0.8, rightSetback / 2)}
            y={safeLength / 2}
            transform={`rotate(90 ${safeWidth - Math.max(0.8, rightSetback / 2)} ${safeLength / 2})`}
            textAnchor="middle"
            fontSize={1.0}
            fill={DETAIL}
            stroke="none"
          >
            RIGHT {rightSetback} ft
          </text>

          {/* =================================================
              OPEN COMPOUND / GARDEN SPACE
             ================================================= */}

          <SiteOpenSpace
            rooms={rooms}
            plotWidth={safeWidth}
            plotLength={safeLength}
            patternId={`garden-${markerId}`}
          />

          {/* =================================================
              PARKING → HOUSE WALKING PATH
             ================================================= */}

          {isGround && (
            <ParkingWalkway
              rooms={rooms}
            />
          )}

          {/* =================================================
              ROOM FILLS (no per-room strokes)
             ================================================= */}

          {rooms.map(
            (
              room,
              index,
            ) => (
              <rect
                key={`fill-${room.name}-${index}`}
                x={room.x}
                y={room.y}
                width={room.width}
                height={room.height}
                fill={PAPER}
                stroke="none"
              />
            ),
          )}

          {/* =================================================
              ARCHITECTURAL WALLS
             ================================================= */}

          <WallLayer
            rooms={rooms}
          />

          {/* =================================================
              ROOM CONTENTS
             ================================================= */}

          {rooms.map(
            (
              room,
              index,
            ) => (
              <g
                key={`${room.name}-${index}`}
              >
                {/* architectural furniture */}
                <Furniture
                  room={room}
                />

                {/* room label */}
                <RoomLabel
                  room={room}
                />

                {/* dimensions */}
                <RoomDimension
                  room={room}
                />

                {/* doors */}
                <Door
                  room={room}
                />

                {/* windows */}
                <Windows
                  room={room}
                />
              </g>
            ),
          )}

          {/* =================================================
              SINGLE MAIN ENTRANCE
             ================================================= */}

          {isGround && (
            <MainEntry
              rooms={rooms}
            />
          )}

          {/* =================================================
              NORTH
             ================================================= */}

          <NorthArrow
            width={safeWidth}
          />

          {/* =================================================
              SITE DIMENSIONS
             ================================================= */}

          <Dimensions
            width={safeWidth}
            length={safeLength}
          />
        </svg>
      </div>
    </div>
  )
}