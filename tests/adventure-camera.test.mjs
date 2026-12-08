import test from 'node:test';
import assert from 'node:assert/strict';
import { adventureCamera, project, inverse } from '../src/client/projection.js';

test('Adventure covers every landscape stage and clamps all map edges at every zoom', () => {
  const source = [1672, 940];
  for (const [width,height] of [[825,375],[933,424],[1280,720]]) {
    for (const zoom of [1,1.5,2,3]) {
      for (const point of [[0,0],[836,470],[1672,940],[-500,2000]]) {
        const fit = adventureCamera(source,width,height,point,zoom);
        assert.ok(fit.offset[0] <= 1e-8 && fit.offset[1] <= 1e-8);
        assert.ok(fit.offset[0]+source[0]*fit.scale >= width-1e-8);
        assert.ok(fit.offset[1]+source[1]*fit.scale >= height-1e-8);
        const matrix = [fit.scale,0,0,fit.scale,...fit.offset];
        const sample = [836,470];
        const roundTrip = inverse(matrix,project(matrix,sample));
        assert.ok(roundTrip.every((value,i) => Math.abs(value-sample[i])<1e-8));
      }
    }
  }
});

test('Adventure edge-to-edge camera never stretches terrain or accepts invalid dimensions', () => {
  const left = adventureCamera([1672,940],825,375,[0,0],1);
  const right = adventureCamera([1672,940],825,375,[1672,940],1);
  assert.equal(left.offset[0],0);
  assert.equal(left.offset[1],0);
  assert.ok(right.offset[1]<0, 'bounded pan exposes the previously cropped lower edge');
  assert.throws(() => adventureCamera([1672,940],0,375,[0,0]), RangeError);
  assert.throws(() => adventureCamera([1672,940],825,375,[NaN,0]), RangeError);
});
