const BASE = "http://localhost:4000/api";

async function call(method: string, path: string, body?: unknown) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json()) as any };
}

async function main() {
  const r = await call("POST", "/readings", {
    question: "What should I focus on in my career?",
    spreadSlug: "three-card",
    reversalsEnabled: true,
  });
  const id = r.data.id;
  await call("POST", `/readings/${id}/shuffle`);
  await call("POST", `/readings/${id}/cut`, {});
  await call("POST", `/readings/${id}/select`, { slots: [7, 23, 41] });

  const early = await call("POST", `/readings/${id}/interpret`);
  console.log("Interpreting before the reveal is refused:", early.status === 409);

  await call("POST", `/readings/${id}/reveal`);
  const out = await call("POST", `/readings/${id}/interpret`);
  console.log("\n--- TRADITIONAL (from our database) ---");
  for (const t of out.data.traditional) {
    console.log(`${t.positionName}: ${t.cardName} (${t.orientation})\n  ${t.meaning}`);
  }

  if (out.data.ai) {
    console.log(`\n--- AI INTERPRETATION (${out.data.ai.model}) ---`);
    for (const c of out.data.ai.cards) console.log(`Card ${c.position}: ${c.interpretation}\n`);
    console.log("Synthesis:", out.data.ai.synthesis);
    console.log("\nReflect on:", out.data.ai.reflection);
  } else {
    console.log("\nAI interpretation not available:", out.data.aiError);
  }

  const again = await call("POST", `/readings/${id}/interpret`);
  console.log("\nCalling again returns the same saved text:", JSON.stringify(again.data) === JSON.stringify(out.data));
}

main();