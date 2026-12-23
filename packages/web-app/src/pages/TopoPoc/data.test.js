import { createDemo } from './data';

it('keeps search and drawing counts in sync with the documents of a demo point', () => {
  const demo = createDemo();
  const { id } = demo.list({ page: 1, size: 1 }).points[0];
  const search = () =>
    demo.list({ page: 1, size: 20 }).points.find(item => item.id === id);
  const pin = () => demo.drawing().points.find(item => item.pointId === id);
  const expectCount = count => {
    expect(search().documentCount).toBe(count);
    expect(demo.point(id).documents).toHaveLength(count);
    expect(pin().documentCount).toBe(count);
  };

  expect(pin()).toBeUndefined();
  demo.position(id, { u: 0.1, v: 0.2 });
  expectCount(0);
  demo.addDocument(id, null, 'Survey notes', 'Description');
  const [document] = demo.point(id).documents;
  expectCount(1);
  demo.unlink(id, document.id);
  expectCount(0);
  demo.link(id, [document]);
  expectCount(1);
});
