import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strength } from "../../src/scripts/network/draw.ts";
import { BAND_HEIGHT, createLayout, enters, grow, seedOf } from "../../src/scripts/network/layout.ts";
import type { NetworkLayout, NetworkNode, NetworkZone } from "../../types/network.ts";

const PAGES = ["/", "/es/", "/projects/", "/es/proyectos/", "/octoform/", "/sharedgraph/"];
const HERO: Record<number, NetworkZone> = {
  1440: { left: 140, top: 130, right: 702, bottom: 600 },
  820: { left: 4, top: 95, right: 570, bottom: 530 },
  390: { left: 0, top: 95, right: 390, bottom: 675 },
};
const WIDTHS = Object.keys(HERO).map(Number);

const build = (path: string, width: number, height = 6000): NetworkLayout =>
  grow(createLayout(seedOf(path), width, [HERO[width]!]), height);

const nodesOf = (layout: NetworkLayout): NetworkNode[] => layout.bands.flatMap((band) => band.nodes);

/** Number of nodes reached from the first one by following the edges. */
function reached(layout: NetworkLayout): number {
  const links = new Map<NetworkNode, NetworkNode[]>(nodesOf(layout).map((node) => [node, []]));
  for (const { a, b } of layout.bands.flatMap((band) => band.edges)) {
    links.get(a)!.push(b);
    links.get(b)!.push(a);
  }
  const seen = new Set<NetworkNode>([nodesOf(layout)[0]!]);
  for (const node of seen) for (const other of links.get(node)!) seen.add(other);
  return seen.size;
}

for (const width of WIDTHS) {
  describe(`the network at ${width} px`, () => {
    const layouts = PAGES.map((path) => build(path, width));

    it("is the same on every visit and differs between pages", () => {
      assert.deepEqual(build("/", width), build("/", width));
      assert.notDeepEqual(nodesOf(build("/", width)), nodesOf(build("/es/", width)));
    });

    it("is one connected drawing", () => {
      for (const layout of layouts) {
        assert.equal(reached(layout), nodesOf(layout).length);
        assert.ok(layout.bands.every((band) => band.nodes.length > 0));
      }
    });

    it("never enters a clear zone", () => {
      for (const layout of layouts) {
        const inside = layout.bands
          .flatMap((band) => band.edges)
          .flatMap(({ points }) => points.slice(1).map((point, index) => [points[index]!, point] as const))
          .filter(([a, b]) => layout.zones.some((zone) => enters(a, b, zone)));
        assert.equal(inside.length, 0);
      }
    });

    it("keeps its bands when the document grows or shrinks", () => {
      const short = build("/", width, 1500);
      const tall = grow(short, 4000);

      short.bands.forEach((band, index) => assert.equal(tall.bands[index], band));
      assert.deepEqual(tall, build("/", width, 4000));
      assert.deepEqual(grow(tall, 1500), short);
      assert.equal(grow(tall, 3900), tall);
    });

    it("never repeats a band", () => {
      for (const layout of layouts) {
        const shapes = layout.bands.map((band, index) =>
          band.nodes.map((node) => `${node.x},${node.y - index * BAND_HEIGHT}`).join(" "),
        );
        assert.equal(new Set(shapes).size, shapes.length);
      }
    });

    it("keeps a bounded number of nodes on a screen", () => {
      const limit = Math.ceil((width * 1800 * 7) / 1e5) + 30;
      for (const layout of layouts) {
        for (const [index, band] of layout.bands.entries()) {
          const near = layout.bands.slice(index, index + 3).flatMap((item) => item.nodes);
          assert.ok(near.length < limit);
          assert.ok(band.nodes.length > 3);
        }
      }
    });
  });
}

describe("the strength of the network", () => {
  const shade = { width: 1440, topHeight: 700, top: 1, deep: 0.5, column: 1120 };
  const close = (value: number, expected: number): void => assert.ok(Math.abs(value - expected) < 0.005);

  it("is faint behind the text of the header and clear towards its right", () => {
    close(strength(200, 200, shade), 0.16);
    close(strength(1300, 200, shade), 1);
  });

  it("is fainter further down, least behind the central column", () => {
    close(strength(720, 3000, shade), 0.42);
    close(strength(40, 3000, shade), 0.58);
  });

  it("changes without a step", () => {
    for (const x of [40, 720, 1300]) {
      for (let y = 0; y < 2000; y += 10) {
        assert.ok(Math.abs(strength(x, y + 10, shade) - strength(x, y, shade)) < 0.08);
      }
    }
  });
});
