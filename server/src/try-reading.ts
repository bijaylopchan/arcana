const BASE = "http://localhost:4000/api";

async function call(method: string, path: string, body?: unknown) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data: any = await res.json();
  return { status: res.status, data };
}

async function main() {
  let r = await call("POST", "/readings", {
    question: "What should I focus on in my career?",
    spreadSlug: "three-card",
    reversalsEnabled: true,
  });
  const id = r.data.id;
  console.log("1. Created reading:", r.status, r.data.status);

  r = await call("POST", `/readings/${id}/shuffle`);
  console.log("2. Shuffled:", r.status, r.data.status, "| deck hidden from browser:", !("deckOrder" in r.data));

  r = await call("POST", `/readings/${id}/shuffle`);
  console.log("   Shuffling again is refused:", r.status === 409);

  r = await call("POST", `/readings/${id}/cut`, { cutIndex: 30 });
  console.log("3. Cut:", r.status, r.data.status);

  r = await call("POST", `/readings/${id}/select`, { slots: [7, 23, 41] });
  console.log("4. Cards locked:", r.status, r.data.status, "| faces hidden before reveal:", r.data.drawn.every((d: any) => !d.card));

  r = await call("POST", `/readings/${id}/select`, { slots: [1, 2, 3] });
  console.log("   Changing the cards is refused:", r.status === 409);

  r = await call("POST", `/readings/${id}/reveal`);
  console.log("5. Revealed:", r.status, r.data.status);
  for (const d of r.data.drawn) {
    console.log(`   ${d.positionName}: ${d.card.name}${d.reversed ? " (reversed)" : ""}`);
  }

  const a = await call("GET", `/readings/${id}`);
  const b = await call("GET", `/readings/${id}`);
  console.log("Refresh gives the same draw:", JSON.stringify(a.data.drawn) === JSON.stringify(r.data.drawn) && JSON.stringify(a.data) === JSON.stringify(b.data));

  // A bad selection: the same card slot twice
  const r2 = await call("POST", "/readings", { question: "Test", spreadSlug: "three-card", reversalsEnabled: false });
  await call("POST", `/readings/${r2.data.id}/shuffle`);
  await call("POST", `/readings/${r2.data.id}/cut`, {});
  const bad = await call("POST", `/readings/${r2.data.id}/select`, { slots: [5, 5, 9] });
  console.log("Duplicate slot is refused:", bad.status === 400, "|", bad.data.error);
}

main();