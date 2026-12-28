import {
  analyzeCarriers,
  analyzeProducts,
  analyzeReturns,
  calculateFinancialSummary,
  getLowStockProducts,
} from "./accounting";
import type { DeliveryCompany, Expense, Locale, Order, Product } from "./types";
import { formatCurrency, round2 } from "./utils";

export interface AiContextData {
  orders: Order[];
  expenses: Expense[];
  products: Product[];
  carriers: DeliveryCompany[];
  locale?: Locale;
}

function detectQuestionLang(question: string): "ar" | "fr" | "en" {
  if (/[\u0600-\u06FF]/.test(question)) return "ar";
  if (
    /\b(combien|bénéfice|profit|produit|retour|livraison|transporteur|dépense|marge|simulation|meilleur|argent|non transféré)\b/i.test(
      question
    )
  ) {
    return "fr";
  }
  return "en";
}

export async function generateAiResponse(
  question: string,
  ctx: AiContextData
): Promise<string> {
  const q = question.trim();
  const lang = detectQuestionLang(q);
  const summary = calculateFinancialSummary(ctx.orders, ctx.expenses);
  const products = analyzeProducts(ctx.orders);
  const carriers = analyzeCarriers(ctx.carriers, ctx.orders);
  const returns = analyzeReturns(ctx.orders);
  const lowStock = getLowStockProducts(ctx.products);

  // Check for empty workspace honestly — never fabricate numbers
  if (ctx.orders.length === 0 && ctx.expenses.length === 0) {
    if (lang === "fr") {
      return "Aucune commande ni dépense n'est encore enregistrée dans votre espace. Ajoutez vos premières commandes ou dépenses pour obtenir une analyse financière réelle basée sur vos données.";
    }
    if (lang === "en") {
      return "No orders or expenses are recorded in your workspace yet. Add your first real orders or expenses so ContaDZ AI can compute insights from your actual data.";
    }
    return "لا توجد طلبيات أو مصاريف مسجلة في حسابك بعد. أضف طلبياتك أو مصاريفك الفعلية ليقوم مساعد ContaDZ AI بتحليل أرقامك الحقيقية بدقة (لا نستخدم بيانات وهمية).";
  }

  // Optional external LLM call if configured in environment
  const apiKey = process.env.AI_API_KEY;
  const apiBase = process.env.AI_API_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.AI_MODEL || "gpt-4o-mini";

  if (apiKey) {
    try {
      const systemContext = JSON.stringify({
        summary,
        topProducts: products.slice(0, 5),
        carriers: carriers.slice(0, 5),
        returns: {
          totalReturned: returns.totalReturned,
          totalReturnLoss: returns.totalReturnLoss,
          topReasons: returns.byReason.slice(0, 3),
          topWilayas: returns.byWilaya.slice(0, 3),
        },
        lowStockCount: lowStock.length,
      });

      const resp = await fetch(`${apiBase.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: `You are ContaDZ AI, a smart accounting analyst for Algerian e-commerce. Reply concisely in ${lang === "ar" ? "Arabic" : lang === "fr" ? "French" : "English"}. Use ONLY the provided real JSON metrics. Never invent numbers.\nData: ${systemContext}`,
            },
            { role: "user", content: q },
          ],
          temperature: 0.2,
        }),
      });
      if (resp.ok) {
        const json = await resp.json();
        const text = json?.choices?.[0]?.message?.content;
        if (typeof text === "string" && text.trim()) {
          return text.trim();
        }
      }
    } catch {
      // Fall through cleanly to deterministic engine
    }
  }

  // Deterministic, 100% data-grounded analytical engine
  const lower = q.toLowerCase();

  // 1. Price / Ad budget simulation
  const pctMatch = q.match(/(\d+(?:\.\d+)?)\s*%/);
  if (
    /محاكاة|تخفيض|سعر|ميزانية|إشهار|simulation|baisse|prix|budget|pub|discount|ads/i.test(
      lower
    )
  ) {
    const delta = pctMatch ? parseFloat(pctMatch[1]) : 10;
    const isAdSim = /إشهار|إعلان|ads|pub|budget|ميزانية/i.test(lower);
    if (isAdSim) {
      const addedAd = round2((summary.adSpend || summary.totalExpenses * 0.2) * (delta / 100));
      const newProfit = round2(summary.netProfit - addedAd);
      const breakEvenRev =
        summary.profitMarginPct > 0
          ? round2(addedAd / (summary.profitMarginPct / 100))
          : 0;
      if (lang === "fr") {
        return `Simulation budget publicitaire (+${delta}%) :\n• Dépense pub supplémentaire estimée : ${formatCurrency(addedAd, "fr")}\n• Nouveau bénéfice net (sans hausse de ventes) : ${formatCurrency(newProfit, "fr")}\n• Chiffre d'affaires additionnel requis pour rentabiliser : ${formatCurrency(breakEvenRev, "fr")}.`;
      }
      return `محاكاة تغيير ميزانية الإشهار (+${delta}%):\n• الزيادة المقدرة في مصاريف الإشهار: ${formatCurrency(addedAd, "ar")}\n• صافي الربح قبل نمو المبيعات: ${formatCurrency(newProfit, "ar")}\n• رقم الأعمال الإضافي المطلوب لنقطة التعادل: ${formatCurrency(breakEvenRev, "ar")}.`;
    } else {
      const revDrop = round2(summary.revenue * (delta / 100));
      const newProfit = round2(summary.netProfit - revDrop);
      if (lang === "fr") {
        return `Simulation remise tarifaire (-${delta}%) :\n• Baisse de CA à volume constant : -${formatCurrency(revDrop, "fr")}\n• Nouveau bénéfice net estimé : ${formatCurrency(newProfit, "fr")} (actuel : ${formatCurrency(summary.netProfit, "fr")}).`;
      }
      return `محاكاة تخفيض الأسعار (-${delta}%):\n• انخفاض رقم الأعمال بنفس عدد الطلبيات: -${formatCurrency(revDrop, "ar")}\n• صافي الربح المتوقع بعد التخفيض: ${formatCurrency(newProfit, "ar")} (الحالي: ${formatCurrency(summary.netProfit, "ar")}).`;
    }
  }

  // 2. Returns loss question
  if (/مرتجع|إرجاع|روتور|خسار|retour|perte|return|loss/i.test(lower)) {
    const topWilaya = returns.byWilaya[0];
    const topReason = returns.byReason[0];
    if (lang === "fr") {
      return `Analyse des retours (données réelles) :\n• Commandes retournées : ${returns.totalReturned} (${summary.returnRatePct}%)\n• Pertes totales liées aux retours : ${formatCurrency(returns.totalReturnLoss, "fr")}\n${topReason ? `• Raison principale : ${topReason.reason} (${topReason.count})\n` : ""}${topWilaya ? `• Wilaya la plus touchée : ${topWilaya.wilaya} (${topWilaya.count} retours)` : ""}`;
    }
    return `تحليل المرتجعات من بياناتك الفعلية:\n• عدد الطلبيات المرتجعة: ${returns.totalReturned} طلبية (بنسبة ${summary.returnRatePct}%)\n• إجمالي خسائر المرتجعات: ${formatCurrency(returns.totalReturnLoss, "ar")}\n${topReason ? `• السبب الأول للإرجاع: ${topReason.reason} (${topReason.count} مرات)\n` : ""}${topWilaya ? `• الولاية الأعلى إرجاعاً: ${topWilaya.wilaya} (${topWilaya.count} طلبيات)` : ""}`;
  }

  // 3. Best delivery company
  if (/توصيل|شركة|livraison|transporteur|carrier|yalidine|zr/i.test(lower)) {
    if (carriers.length === 0) {
      return lang === "fr"
        ? "Aucun transporteur n'est encore configuré. Ajoutez vos sociétés de livraison dans la section Livraison."
        : "لم تقم بإضافة شركات التوصيل بعد. يمكنك إضافتها من قسم شركات التوصيل لمقارنة أدائها.";
    }
    const best = carriers[0];
    if (lang === "fr") {
      return `Meilleur transporteur selon vos données :\n• ${best.name} (Score : ${best.score}/100)\n• Taux de livraison : ${best.successRatePct}% | Retours : ${best.returnRatePct}%\n• Montant en attente de transfert : ${formatCurrency(best.pendingAmount, "fr")}\n• Délai moyen de transfert : ${best.settlementDays} jours.`;
    }
    return `أفضل شركة توصيل بناءً على بياناتك الفعلية:\n• ${best.name} (التقييم: ${best.score}/100)\n• نسبة التسليم الناجح: ${best.successRatePct}% | نسبة المرتجعات: ${best.returnRatePct}%\n• مستحقات غير محولة لديها: ${formatCurrency(best.pendingAmount, "ar")}\n• مدة تحويل الأموال: ${best.settlementDays} أيام.`;
  }

  // 4. Uncollected / pending cash with carriers
  if (/مستحق|غير محول|تحصيل|أموال|en attente|transfér|créance|pending|receiv/i.test(lower)) {
    if (lang === "fr") {
      return `Situation de trésorerie réelle :\n• Argent déjà encaissé : ${formatCurrency(summary.collectedCash, "fr")}\n• Créances chez les transporteurs (non transférées) : ${formatCurrency(summary.cashWithCarriers, "fr")}\n• Flux de trésorerie net : ${formatCurrency(summary.cashFlowNet, "fr")}.`;
    }
    return `وضعية الأموال والمستحقات الحالية:\n• الأموال المحصلة فعلياً: ${formatCurrency(summary.collectedCash, "ar")}\n• المستحقات غير المحولة لدى شركات التوصيل: ${formatCurrency(summary.cashWithCarriers, "ar")}\n• صافي التدفق النقدي: ${formatCurrency(summary.cashFlowNet, "ar")}.`;
  }

  // 5. Most profitable product
  if (/منتج|أكثر ربح|produit|rentable|product|best sell/i.test(lower)) {
    if (products.length === 0) {
      return lang === "fr"
        ? "Aucune vente de produit livrée pour identifier le produit le plus rentable."
        : "لا توجد طلبيات مسلمة تحتوي على تفاصيل منتجات لتحديد المنتج الأكثر ربحية بعد.";
    }
    const top = products[0];
    if (lang === "fr") {
      return `Produit le plus rentable :\n• ${top.name}\n• Unités livrées : ${top.unitsSold} | Retournées : ${top.unitsReturned}\n• CA : ${formatCurrency(top.revenue, "fr")} | Bénéfice brut : ${formatCurrency(top.grossProfit, "fr")} (${top.marginPct}%).`;
    }
    return `المنتج الأكثر ربحية بناءً على بياناتك:\n• ${top.name}\n• الكمية المسلمة: ${top.unitsSold} | المرتجعة: ${top.unitsReturned}\n• رقم الأعمال: ${formatCurrency(top.revenue, "ar")}\n• الربح الإجمالي: ${formatCurrency(top.grossProfit, "ar")} (هامش ${top.marginPct}%).`;
  }

  // 6. Expenses analysis
  if (/مصاريف|مصروف|إنفاق|dépense|expense|cost/i.test(lower)) {
    if (lang === "fr") {
      return `Répartition des coûts réels :\n• COGS (coût d'achat) : ${formatCurrency(summary.cogs, "fr")}\n• Publicité : ${formatCurrency(summary.adSpend, "fr")}\n• Livraison : ${formatCurrency(summary.deliveryCosts, "fr")}\n• Emballage : ${formatCurrency(summary.packagingCosts, "fr")}\n• Pertes retours : ${formatCurrency(summary.returnLosses, "fr")}\n• Autres charges : ${formatCurrency(summary.operatingExpenses, "fr")}.`;
    }
    return `تحليل المصاريف والتكاليف الفعلية:\n• تكلفة البضاعة المباعة (COGS): ${formatCurrency(summary.cogs, "ar")}\n• مصاريف الإشهار: ${formatCurrency(summary.adSpend, "ar")}\n• تكاليف التوصيل: ${formatCurrency(summary.deliveryCosts, "ar")}\n• التغليف: ${formatCurrency(summary.packagingCosts, "ar")}\n• خسائر المرتجعات: ${formatCurrency(summary.returnLosses, "ar")}\n• مصاريف تشغيلية أخرى: ${formatCurrency(summary.operatingExpenses, "ar")}.`;
  }

  // Default: Comprehensive Profit & Risk Executive Summary
  const warnings: string[] = [];
  if (summary.returnRatePct > 25) {
    warnings.push(
      lang === "fr"
        ? `⚠️ Taux de retour élevé (${summary.returnRatePct}%) — vérifiez la confirmation téléphonique.`
        : `⚠️ نسبة المرتجعات مرتفعة (${summary.returnRatePct}%) — راجع تأكيد الطلبيات وشركات التوصيل.`
    );
  }
  if (summary.netProfit < 0) {
    warnings.push(
      lang === "fr"
        ? `⚠️ Activité en perte nette (${formatCurrency(summary.netProfit, "fr")}).`
        : `⚠️ صافي الربح سلبي (${formatCurrency(summary.netProfit, "ar")}) — يجب تقليص التكاليف أو تحسين الأسعار.`
    );
  }
  if (lowStock.length > 0) {
    warnings.push(
      lang === "fr"
        ? `⚠️ ${lowStock.length} produit(s) en stock bas.`
        : `⚠️ يوجد ${lowStock.length} منتج(ات) وصلت إلى حد التنبيه في المخزون.`
    );
  }

  if (lang === "fr") {
    return `Résumé financier réel ContaDZ :\n• Chiffre d'affaires : ${formatCurrency(summary.revenue, "fr")}\n• Bénéfice net réel : ${formatCurrency(summary.netProfit, "fr")} (marge ${summary.profitMarginPct}%)\n• Commandes : ${summary.totalOrders} (${summary.deliveredOrders} livrées, ${summary.returnedOrders} retours)\n• Créances transporteurs : ${formatCurrency(summary.cashWithCarriers, "fr")}${warnings.length ? `\n\nAlertes :\n${warnings.join("\n")}` : ""}`;
  }
  if (lang === "en") {
    return `ContaDZ Real Financial Summary:\n• Revenue: ${formatCurrency(summary.revenue, "en")}\n• True Net Profit: ${formatCurrency(summary.netProfit, "en")} (${summary.profitMarginPct}% margin)\n• Orders: ${summary.totalOrders} (${summary.deliveredOrders} delivered, ${summary.returnedOrders} returned)\n• Pending Carrier Cash: ${formatCurrency(summary.cashWithCarriers, "en")}${warnings.length ? `\n\nAlerts:\n${warnings.join("\n")}` : ""}`;
  }
  return `ملخص الأداء المالي الحقيقي (ContaDZ):\n• رقم الأعمال: ${formatCurrency(summary.revenue, "ar")}\n• صافي الربح الحقيقي: ${formatCurrency(summary.netProfit, "ar")} (هامش ${summary.profitMarginPct}%)\n• الطلبيات: ${summary.totalOrders} (مسلمة: ${summary.deliveredOrders} | مرتجعة: ${summary.returnedOrders})\n• أموال لدى شركات التوصيل: ${formatCurrency(summary.cashWithCarriers, "ar")}${warnings.length ? `\n\nتنبيهات:\n${warnings.join("\n")}` : ""}`;
}
