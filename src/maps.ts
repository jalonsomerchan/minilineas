import { z } from "zod";
export const colors = [
  "#fa484d",
  "#1674ee",
  "#ffb718",
  "#00ac83",
  "#9053e4",
  "#fb7a29",
  "#df409a",
  "#248797",
  "#956146",
];
const point = z.object({
  x: z.number().min(-500).max(1500),
  y: z.number().min(-500).max(1200),
});
const path = z.array(point).min(2).max(500);
export const schema = z.object({
  version: z.literal(1),
  name: z.string().trim().min(1).max(45),
  seed: z.number().int(),
  water: z
    .array(
      z.object({
        points: path,
        width: z.number().min(0).max(500),
        kind: z.enum(["agua", "tierra", "barrera", "zona"]),
      }),
    )
    .max(500),
  vehicle: z.enum(["Metro", "Tranvía", "Exprés"]),
  speed: z.number().min(10).max(300),
  capacity: z.number().int().min(1).max(50),
  limit: z.number().int().min(3).max(9),
  cross: z.number().int().min(0).max(99),
  bridge: z.boolean(),
  demand: z.number().min(0.1).max(5),
  target: z.number().int().positive(),
  rule: z.number().int().min(0).max(5),
  required: z.enum(["Metro", "Tranvía", "Exprés"]).default("Metro"),
  bonus: z
    .union([
      z.literal(-1),
      z.literal(0),
      z.literal(2),
      z.literal(3),
      z.literal(4),
    ])
    .default(-1),
  palette: z.array(z.string().regex(/^#[\da-f]{6}$/i)).length(9),
  initial: z
    .array(point.extend({ type: z.number().int().min(0).max(9) }))
    .max(200),
  fixed: z.array(z.array(z.number().int().nonnegative()).min(2)).max(3),
  reward: z.number().int().min(1).max(5),
  maxStations: z.number().int().min(3).max(500),
  unlock: z.number(),
  ordinary: z.number().positive(),
  hub: z.number().positive(),
  grace: z.number().positive(),
});
export type City = z.infer<typeof schema>;
export type Point = z.infer<typeof point>;
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const mix = (a: Point, b: Point, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
export function terrain(c: City, p: Point) {
  let kind = "tierra";
  for (const { points: s, width: w, kind: k } of c.water) {
    let hit = false;
    for (let i = 0, j = s.length - 1; i < s.length; j = i++) {
      const a = s[j],
        b = s[i];
      if (w) {
        if (!i) continue;
        const t =
          ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) /
          (dist(a, b) ** 2 || 1);
        if (dist(p, mix(a, b, Math.max(0, Math.min(t, 1)))) <= w / 2) {
          hit = true;
          break;
        }
      } else if (
        a.y > p.y != b.y > p.y &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
      )
        hit = !hit;
    }
    if (hit) kind = k;
  }
  return kind;
}
export function valid(c: City, p: Point) {
  const k = terrain(c, p);
  return (
    p.x >= 20 &&
    p.x <= 980 &&
    p.y >= 20 &&
    p.y <= 680 &&
    (k === "zona" ||
      (k === "tierra" && !c.water.some((w) => w.kind === "zona")))
  );
}
// Width zero denotes a coastline polygon. Coordinates are normalized to 1000 × 700.
const atlas = `Londres|36 0 430 170 430 245 505 345 505 425 425 425 350 505 270 610 270 705 365 775 365 840 300 840 240 900 240 960 300 1000 300
París|29 100 0 230 130 160 200 160 345 245 430 380 295 545 295 730 480 730 560 870 700
Nueva York|70 170 700 170 560 465 0;52 410 700 345 545 555 345 555 235 800 0;0 0 590 160 555 340 520 520 700 0 700
Varsovia|48 640 0 640 140 490 290 490 465 350 605 350 700
Lisboa|0 0 580 420 450 650 280 690 0 1000 0 1000 310 790 420 640 460 350 540 210 700 0 700
Tokio|0 520 700 545 440 670 350 680 430 800 390 1000 600 1000 700;28 380 0 435 145 435 270 620 455;20 610 0 610 100 830 320 830 470
Chicago|0 670 0 620 260 680 410 690 580 870 700 1000 700 1000 0;19 320 0 420 170 420 320 640 320;18 420 320 420 480 210 690
Budapest|56 530 0 455 180 455 340 565 450 565 700;26 530 0 530 125 455 250
Berlín|24 0 255 170 255 235 320 405 320 470 255 550 255 640 345 640 425 915 510 1000 620;17 235 320 120 520 40 700
Melbourne|0 0 500 260 475 430 540 515 700 0 700;26 1000 240 845 395 720 270 555 270 400 425 190 425 150 535
Hong Kong|0 0 280 170 355 260 260 380 310 480 370 595 295 700 310 800 175 1000 160 1000 700 0 700;-0 225 530 425 415 730 385 845 535 640 650 385 625
Barcelona|0 0 700 350 605 755 320 1000 70 1000 700;25 615 0 615 200 820 330
Osaka|0 0 210 225 345 350 700 0 700;36 200 415 425 190 650 190 810 0;20 225 380 485 305 625 175;23 275 560 545 480 620 700
Estocolmo|86 0 365 270 365 410 280 560 380 755 255 1000 255;50 270 365 455 505 625 505 755 255;68 755 255 860 430 1000 430
San Petersburgo|0 0 0 190 0 225 190 395 350 210 515 0 580;50 300 220 525 200 525 375 625 475 795 475 1000 680;32 525 200 430 315 240 415
Boston|0 1000 0 735 185 790 295 630 300 665 465 555 545 855 700 1000 700;38 0 120 225 345 455 345 610 190 730 190
Montreal|70 100 700 340 460 560 395 875 80 1000 80;44 0 515 300 215 525 165 690 0;25 420 700 530 500 850 180 1000 155
San Francisco|0 0 0 1000 0 1000 200 795 260 690 455 820 700 565 700 455 450 465 235 325 145 165 185 115 700 0 700
São Paulo|23 0 120 145 265 465 265 540 190 815 190 1000 375;19 145 265 145 430 380 665 380 700
Seúl|66 0 160 245 405 410 405 520 515 690 515 920 285 1000 285;22 690 515 690 300 805 185 805 0
Santiago de Chile|21 0 480 220 380 505 380 670 215 850 215 1000 65
Washington D. C.|55 0 125 365 305 365 465 565 665 565 700;34 455 555 690 405 750 255 975 30
Taskent|16 95 700 320 475 320 320 590 50 590 0;16 350 700 710 340 850 340 1000 190
Singapur|0 0 0 1000 0 1000 700 0 700;-0 0 270 270 50 440 135 670 95 990 340 810 470 570 470 445 605 240 500 95 550;24 530 490 435 375 270 375
El Cairo|58 385 0 505 200 505 410 410 510 410 700;25 480 150 425 230 425 325 505 410
Estambul|74 685 0 555 200 620 315 470 510 385 700;0 0 700 0 540 250 485 475 505 720 640 1000 560 1000 700;28 525 415 340 320 215 195
Shanghái|43 260 700 545 545 545 420 430 305 430 225 555 225 680 350 760 270 760 120 880 0;16 0 155 280 155 445 300
Cantón|45 0 310 230 310 340 420 640 420 760 300 1000 300;38 230 310 230 500 365 585 680 585 760 300;43 680 585 820 700
Nankín|83 0 615 255 505 370 275 580 65 1000 65;28 250 520 190 395 360 210 495 150
Chongqing|55 0 580 295 285 490 480 655 480 835 300 835 0;38 120 0 120 165 355 165 655 480
Mumbai|0 0 0 295 0 215 235 335 480 315 635 445 550 520 335 625 370 590 700 0 700;49 605 0 680 185 555 420
Adís Abeba|13 315 0 315 185 515 385 515 510 705 700;12 685 0 590 190 590 300 515 385
Lagos|0 0 475 410 475 575 310 615 105 1000 210 1000 700 0 700;-0 95 590 620 475 1000 460 1000 555 320 650
Auckland|0 0 0 1000 0 1000 480 715 335 495 335 345 230 190 300 0 125;-0 255 0 680 0 625 235 510 245;0 0 700 0 420 325 535 520 700
Madrid|22 145 0 290 145 290 390 460 560 665 560 805 700
Londres 1960|43 0 535 245 535 380 400 380 325 470 235 630 235 740 345 865 345 1000 210
París 1937|36 0 160 145 305 145 460 270 460 455 275 620 275 1000 655;16 455 275 510 330 675 330
Nueva York 1972|78 0 635 335 300 455 0;46 315 700 260 535 495 300 495 225 720 0;0 0 500 315 620 505 700 0 700`;
export const cities = atlas.split("\n").map((row, i): City => {
  const [name, data] = row.split("|"),
    fast = [5, 12, 26, 27].includes(i),
    tram = [9, 15, 31].includes(i);
  return {
    version: 1,
    name,
    seed: 123 + i * 379,
    water: data.split(";").map((line) => {
      const [w, ...p] = line.split(" ").map(Number);
      return {
        width: w,
        kind: Object.is(w, -0) ? "tierra" : "agua",
        points: Array.from({ length: p.length / 2 }, (_, j) => ({
          x: p[j * 2],
          y: p[j * 2 + 1],
        })),
      };
    }),
    vehicle: fast ? "Exprés" : tram ? "Tranvía" : "Metro",
    speed: fast ? 136 : tram ? 70 : 96,
    capacity: fast ? 8 : tram || i === 24 ? 4 : 6,
    limit: 6 + (i % 4),
    cross: 3 + (i % 3),
    bridge: i % 3 !== 0,
    demand: 0.83 + i * 0.008,
    rule: fast || tram ? 5 : i % 5,
    required: fast ? "Exprés" : tram ? "Tranvía" : "Metro",
    bonus: -1,
    target: 200 + (i % 7) * 50,
    palette: colors.map((_, j) => colors[(j + i * 2) % 9]),
    initial: [],
    fixed: [],
    reward: fast ? 2 : 1,
    maxStations: 140,
    unlock: i < 3 || i === 34 ? 0 : 200 + (i % 7) * 50,
    ordinary: 6,
    hub: 18,
    grace: 45,
  };
});
