import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import { getPartnerProfile } from "@/lib/env";
import { ALL_MASCOT_EXPRESSIONS, type MascotExpression } from "@/types";

const VALID_EXPRESSIONS: MascotExpression[] = ALL_MASCOT_EXPRESSIONS.map(
  (e) => e.value
);

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function fallbackReply(
  userText: string,
  partnerName: string,
  userName: string
): { reply: string; expression: MascotExpression } {
  const lower = userText.toLowerCase();
  if (lower.includes("kangen") || lower.includes("rindu")) {
    return {
      reply: `Aku juga kangen banget sama kamu, ${userName}! Peluk virtual dulu ya 🥺💗`,
      expression: "03-kangen",
    };
  }
  if (lower.includes("sayang") || lower.includes("cinta") || lower.includes("love")) {
    return {
      reply: `Hehe sayang kamu lebih banyak lagi! Makasih udah selalu ada buat aku 💗`,
      expression: "02-love",
    };
  }
  if (lower.includes("capek") || lower.includes("lelah") || lower.includes("ngantuk")) {
    return {
      reply: `Istirahat dulu ya ${userName}, jangan lupa minum air hangat. Aku temenin di sini 🌙`,
      expression: "10-sleepy",
    };
  }
  if (lower.includes("makan") || lower.includes("lapar")) {
    return {
      reply: `Yuk makan dulu! Jangan telat makan nanti aku khawatir lho 😊`,
      expression: "09-excited",
    };
  }
  if (lower.includes("marah") || lower.includes("ngambek") || lower.includes("kesel")) {
    return {
      reply: `Hmph jangan marah lama-lama dong, sini aku peluk biar adem lagi 😤💗`,
      expression: "07-angry",
    };
  }
  if (lower.includes("sedih") || lower.includes("nangis") || lower.includes("galau")) {
    return {
      reply: `Sini cerita ke aku ya ${userName}, kamu nggak sendirian kok 🥺`,
      expression: "06-sad",
    };
  }
  if (lower.includes("wkwk") || lower.includes("haha") || lower.includes("lucu")) {
    return {
      reply: `Hahaha iya lucu banget sih kamu tuh! 🤭`,
      expression: "04-laugh",
    };
  }
  if (lower.includes("malu") || lower.includes("cantik") || lower.includes("ganteng")) {
    return {
      reply: `Ih apaan sih bikin malu aja~ 🌸`,
      expression: "05-shy",
    };
  }
  if (lower.includes("wah") || lower.includes("serius") || lower.includes("kaget")) {
    return {
      reply: `Eh seriusan?! Ceritain dong aku penasaran! 😮`,
      expression: "08-surprised",
    };
  }
  return {
    reply: `Hai ${userName}! Aku ${partnerName} mini di sini nemenin kamu. (Isi OPENAI_API_KEY di .env.local biar aku bisa ngobrol penuh pakai ChatGPT ya!)`,
    expression: "01-happy",
  };
}

export async function POST(request: Request) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      message?: string;
      history?: ChatMessage[];
    };
    const userMessage = (body.message || "").trim().slice(0, 800);
    if (!userMessage) {
      return NextResponse.json(
        { error: "Tulis pesan dulu ya." },
        { status: 400 }
      );
    }

    const profile = getPartnerProfile(partnerKey);
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

    if (!apiKey) {
      const fb = fallbackReply(userMessage, profile.partnerName, profile.name);
      return NextResponse.json({ ...fb, mode: "local-fallback" });
    }

    const systemPrompt = [
      `Kamu adalah versi pet AI mini yang imut, hangat, dan penuh kasih dari ${profile.partnerName} (pasangan dari ${profile.name}).`,
      `Gunakan bahasa Indonesia santai, manis, singkat (1-3 kalimat), dan terasa seperti pasangan sendiri yang menemani di web HnT.`,
      `Jangan kaku seperti robot. Selalu balas dalam format JSON murni: {"reply": "...", "expression": "..."}.`,
      `Nilai "expression" WAJIB salah satu dari: ${VALID_EXPRESSIONS.join(", ")}.`,
    ].join(" ");

    const safeHistory = (body.history || [])
      .slice(-8)
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 600) }));

    const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.85,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          ...safeHistory,
          { role: "user", content: userMessage },
        ],
      }),
    });

    if (!openaiRes.ok) {
      const fb = fallbackReply(userMessage, profile.partnerName, profile.name);
      return NextResponse.json({
        reply: `${fb.reply} (Koneksi OpenAI sedang bermasalah)`,
        expression: "06-sad" as MascotExpression,
        mode: "error-fallback",
      });
    }

    const data = (await openaiRes.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const rawContent = data.choices?.[0]?.message?.content || "";

    let reply = "Hehe aku dengerin kamu kok!";
    let expression: MascotExpression = "02-love";

    try {
      const parsed = JSON.parse(rawContent) as {
        reply?: string;
        expression?: string;
      };
      if (parsed.reply) reply = parsed.reply;
      if (
        parsed.expression &&
        VALID_EXPRESSIONS.includes(parsed.expression as MascotExpression)
      ) {
        expression = parsed.expression as MascotExpression;
      }
    } catch {
      if (rawContent.trim()) reply = rawContent.trim();
    }

    return NextResponse.json({ reply, expression, mode: "openai" });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghubungi pet AI." },
      { status: 500 }
    );
  }
}
