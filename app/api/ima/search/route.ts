const IMA_SEARCH_ENDPOINT = "https://ima.qq.com/openapi/wiki/v1/search_knowledge";

type ImaSearchResponse = {
  code?: number;
  msg?: string;
  data?: {
    info_list?: Array<{
      media_id?: string;
      title?: string;
      parent_folder_id?: string;
      highlight_content?: string;
    }>;
    is_end?: boolean;
    next_cursor?: string;
  };
};

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求格式不正确" }, { status: 400 });
  }

  const query = typeof body === "object" && body !== null && "query" in body
    ? String(body.query).trim().slice(0, 200)
    : "";
  if (!query) return Response.json({ error: "请输入要搜索的问题" }, { status: 400 });

  const clientId = process.env.IMA_OPENAPI_CLIENTID;
  const apiKey = process.env.IMA_OPENAPI_APIKEY;
  const knowledgeBaseId = process.env.IMA_KNOWLEDGE_BASE_ID;
  if (!clientId || !apiKey || !knowledgeBaseId) {
    return Response.json(
      { error: "ima 尚未配置：请设置 IMA_OPENAPI_CLIENTID、IMA_OPENAPI_APIKEY 和 IMA_KNOWLEDGE_BASE_ID" },
      { status: 503 },
    );
  }

  try {
    const upstream = await fetch(IMA_SEARCH_ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "ima-openapi-clientid": clientId,
        "ima-openapi-apikey": apiKey,
      },
      body: JSON.stringify({
        query,
        knowledge_base_id: knowledgeBaseId,
        cursor: "",
      }),
      cache: "no-store",
    });

    const payload = (await upstream.json()) as ImaSearchResponse;
    if (!upstream.ok || payload.code !== 0) {
      return Response.json(
        { error: payload.msg || `ima 请求失败（${upstream.status}）` },
        { status: 502 },
      );
    }

    return Response.json({
      results: payload.data?.info_list ?? [],
      isEnd: payload.data?.is_end ?? true,
      nextCursor: payload.data?.next_cursor ?? "",
    }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "无法连接 ima，请稍后重试" }, { status: 502 });
  }
}
