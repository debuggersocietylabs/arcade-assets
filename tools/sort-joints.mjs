// Babylon computes bone matrices in list order, so every bone must come after its parent. FBX exports don't
// guarantee that (symptom: parts of a character vanish). Reorder the joints and remap the skin data to match.
export function sortJoints(doc) {
  const depth = (node) => (node.getParentNode() ? 1 + depth(node.getParentNode()) : 0);
  for (const skin of doc.getRoot().listSkins()) {
    const joints = skin.listJoints();
    const order = joints.map((_, i) => i).sort((a, b) => depth(joints[a]) - depth(joints[b]) || a - b);
    const newIndex = new Map(order.map((old, now) => [old, now]));

    const ibm = skin.getInverseBindMatrices();
    const matrices = order.map((old) => ibm.getElement(old, []));
    matrices.forEach((m, i) => ibm.setElement(i, m));

    // The exporter names the first listed bone as the skeleton root even when it is, say, the head. Babylon then
    // builds a broken skeleton (most of the body disappears). The property is optional, so drop it.
    skin.setSkeleton(null);

    joints.forEach((j) => skin.removeJoint(j));
    order.forEach((old) => skin.addJoint(joints[old]));

    const done = new Set();
    for (const node of doc.getRoot().listNodes().filter((n) => n.getSkin() === skin)) {
      for (const prim of node.getMesh().listPrimitives()) {
        const attr = prim.getAttribute('JOINTS_0');
        if (!attr || done.has(attr)) continue;
        done.add(attr);
        const values = attr.getArray();
        for (let i = 0; i < values.length; i++) values[i] = newIndex.get(values[i]);
        attr.setArray(values);
      }
    }
  }
}
