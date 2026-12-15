// Production is provisioned. Owner creation is restricted to trusted administrators.
Deno.serve(() => new Response("Setup is closed.", { status: 410 }));
