// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Synthetic ski day with known runs/lifts, shared by the test scripts.
import type { Point } from '../src/analysis';

export type Expected = { runs: number; lifts: number; descent: number; maxSpeed: number };

export function synthDay(seed0: number): { pts: Point[]; exp: Expected } {
  let seed = seed0;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());

  const pts: Point[] = [];
  let t = Date.UTC(2026, 11, 8, 9, 0, 0);
  let lat = 47.13;
  let lon = 10.27;
  let alt = 1400;
  const DT = 2; // s between fixes
  const M_PER_DEG_LAT = 111320;

  function emit(spd: number) {
    pts.push({
      t,
      lat: lat + (gauss() * 3) / M_PER_DEG_LAT,
      lon: lon + (gauss() * 3) / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180)),
      alt: alt + gauss() * 6 + (rand() < 0.01 ? 60 : 0), // noise + occasional spike
      acc: 5 + rand() * 10,
      spd: Math.max(0, spd + gauss() * 0.3),
    });
  }
  function move(seconds: number, hSpeed: number, vSpeed: number, heading: number) {
    for (let s = 0; s < seconds; s += DT) {
      const d = hSpeed * DT;
      lat += (d * Math.cos(heading)) / M_PER_DEG_LAT;
      lon += (d * Math.sin(heading)) / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
      alt += vSpeed * DT;
      t += DT * 1000;
      emit(hSpeed);
    }
  }
  const stand = (seconds: number) => move(seconds, 0, 0, 0);

  const exp: Expected = { runs: 0, lifts: 0, descent: 0, maxSpeed: 0 };

  function liftRide(gain: number, vSpeed = 1.5) {
    stand(240); // queue
    move(gain / vSpeed, 4, vSpeed, 0);
    stand(60); // getting off, buckling
    exp.lifts++;
  }
  function skiRun(drop: number, speeds: number[], stopMid = 0) {
    const segDrop = drop / speeds.length;
    speeds.forEach((v, i) => {
      const slope = 0.25; // vertical/horizontal
      const secs = segDrop / (v * slope);
      move(secs, v, -v * slope, Math.PI + i);
      if (stopMid && i === Math.floor(speeds.length / 2)) stand(stopMid);
      exp.maxSpeed = Math.max(exp.maxSpeed, v);
    });
    exp.runs++;
    exp.descent += drop;
  }

  stand(300); // parking, boots
  move(120, 1.2, 0.05, 1); // walk to lift (slight climb, must not count)
  liftRide(600, 2.5); // gondola
  skiRun(300, [10, 14, 12]);
  liftRide(300);
  skiRun(300, [8, 16, 11], 60); // with a 1-minute stop
  liftRide(300);
  skiRun(150, [12, 18]);
  stand(45 * 60); // lunch at mid station
  skiRun(150, [9, 13]);
  liftRide(250, 1.0); // slow T-bar
  skiRun(250, [10, 20, 15]);
  liftRide(250);
  skiRun(850, [12, 15, 17, 14, 11]); // long run back to the valley
  stand(600);

  return { pts, exp };
}
