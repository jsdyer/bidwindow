import test from "node:test";
import assert from "node:assert/strict";
import { duration, netChange, summarize } from "../web/deadlines.mjs";

const later = [1,"2026-03-07T14:00:00","2026-03-09T14:30:00"];
const earlier = [2,"2026-03-09T14:30:00","2026-03-09T14:00:00"];

test("source clock is fixed across DST, including changes shorter than a day", () => {
  assert.equal(duration(netChange([later])), "2 days 30 min later");
  assert.equal(duration(netChange([earlier])), "30 min earlier");
  assert.equal(duration(netChange([later, earlier])), "2 days later");
  assert.equal(duration(netChange([earlier,[3,earlier[2],earlier[1]]])), "No net change");
});

test("net time excludes missing editions", () => {
  const afterGap = [7,"2026-04-10T12:00:00","2026-04-08T11:29:30"];
  assert.equal(duration(netChange([later, afterGap])), "30 sec earlier");
});

test("buyer rows can select an exact name, including an unspecified buyer", () => {
  const r = { pairs: 2, events: [later, earlier], buyer: "Health" };
  const data = {
    x: r,
    y: { ...r, buyer: "Health Canada", events: [earlier] },
    z: { ...r, buyer: "", events: [] },
    unpaired: { ...r, pairs: 0, events: [] },
  };
  assert.equal(summarize(data, "health").total, 2);
  assert.deepEqual(summarize(data, "Health", true).buyers, [{name:"Health",n:1,k:1}]);
  assert.equal(summarize(data, "Health Canada", true).extended, 0);
  assert.equal(summarize(data, "", true).total, 1);
});
