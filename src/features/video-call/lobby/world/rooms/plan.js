export const hall = { width: 26, depth: 22, height: 6 }
export const studyTables = [[-7, -4], [7, -4], [-7, 5], [7, 5]]
export const planters = [[-10, -9.8], [10, -9.8], [-10, 9.8], [10, 9.8], [-12, 0], [12, 0]]
export const seats = [-1, 1].flatMap(side => [-6, 6].map(z => [side, z]))
export const bookshelves = [-5.35, -7.55]
export const desks = [5.35, 8.1]

// Bounds are in world units and include the seat backs and stools.
export const obstacles = [
  ...bookshelves.map(x => [x, -10.45, 1.08, .42]),
  ...desks.map(x => [x, -10.1, 1.33, .61]),
  ...seats.flatMap(([side, z]) => [
    [side * 12, z, .77, 1.89], [side * 10.41, z, .57, .57],
  ]),
  ...studyTables.map(([x, z]) => [x, z, 1.66, 1.48]),
  ...planters.map(([x, z]) => [x, z, .58, .58]),
  ...[-1, 1].map(side => [side * 3.45, 9.95, .53, .53]),
]

export const studioPlan = {
  spawn: [0, 2.2],
  pitch: -.075,
  bounds: [-12.45, 12.45, -10.15, 10.27],
  obstacles,
}
