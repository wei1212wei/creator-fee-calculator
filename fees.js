// 2026–2027 Digital Product & SaaS Payout Fee Comparison Calculator (Pure, Deterministic, 100% Client-Side)
// Public standard list fee formulas (all editable in UI as fees can vary by card region, currency conversion & plan):
// - Gumroad Direct: 10% + $0.50 Gumroad fee + ~2.9% + $0.30 payment processing (total ~12.9% + $0.80)
// - Gumroad Discover: 30% flat (marketplace discovery sale)
// - Lemon Squeezy (MoR): 5% + $0.50 (+1.5% international card when cross-border)
// - Paddle (MoR): 5% + $0.50
// - Polar.sh (MoR): 4% + $0.40 (+1.5% international card when cross-border)
// - Stripe Direct (Non-MoR): 2.9% + $0.30 (+1.5% international card when cross-border; creator handles tax/VAT)

export const PLATFORMS = [
  {
    id: 'gumroad-direct',
    name: 'Gumroad (Direct Sale)',
    mor: true,
    basePct: 12.9, // 10% platform + 2.9% card processing
    intlExtraPct: 0,
    fixedUsd: 0.8, // $0.50 Gumroad + $0.30 card
    note: '10% + $0.50 platform + ~2.9% + $0.30 processing (MoR)'
  },
  {
    id: 'gumroad-discover',
    name: 'Gumroad (Discover)',
    mor: true,
    basePct: 30.0,
    intlExtraPct: 0,
    fixedUsd: 0,
    note: '30% flat marketplace fee on Discover referrals (MoR)'
  },
  {
    id: 'lemon-squeezy',
    name: 'Lemon Squeezy',
    mor: true,
    basePct: 5.0,
    intlExtraPct: 1.5,
    fixedUsd: 0.5,
    note: '5% + $0.50 (+1.5% international cards; MoR)'
  },
  {
    id: 'paddle',
    name: 'Paddle',
    mor: true,
    basePct: 5.0,
    intlExtraPct: 0,
    fixedUsd: 0.5,
    note: '5% + $0.50 standard Merchant of Record fee'
  },
  {
    id: 'polar',
    name: 'Polar.sh',
    mor: true,
    basePct: 4.0,
    intlExtraPct: 1.5,
    fixedUsd: 0.4,
    note: '4% + $0.40 (+1.5% international cards; MoR)'
  },
  {
    id: 'stripe-direct',
    name: 'Stripe Direct (Non-MoR)',
    mor: false,
    basePct: 2.9,
    intlExtraPct: 1.5,
    fixedUsd: 0.3,
    note: '2.9% + $0.30 (+1.5% intl); you manage global VAT/sales tax'
  }
];

function nonNeg(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function calculatePlatformPayout(platform, {
  priceUsd = 19,
  monthlyUnits = 50,
  intlBuyerPct = 40
} = {}) {
  const price = nonNeg(priceUsd);
  const units = Math.round(nonNeg(monthlyUnits));
  const intlRatio = Math.min(nonNeg(intlBuyerPct), 100) / 100;

  const effectiveRatePct = platform.basePct + platform.intlExtraPct * intlRatio;
  const feePerSale = price > 0 ? Math.min(price, price * (effectiveRatePct / 100) + platform.fixedUsd) : 0;
  const netPerSale = Math.max(price - feePerSale, 0);
  const actualFeePct = price > 0 ? (feePerSale / price) * 100 : 0;

  const monthlyGross = price * units;
  const monthlyFees = feePerSale * units;
  const monthlyNet = netPerSale * units;
  const annualNet = monthlyNet * 12;

  return {
    id: platform.id,
    name: platform.name,
    mor: platform.mor,
    note: platform.note,
    feePerSale: round2(feePerSale),
    netPerSale: round2(netPerSale),
    actualFeePct: round2(actualFeePct),
    monthlyGross: round2(monthlyGross),
    monthlyFees: round2(monthlyFees),
    monthlyNet: round2(monthlyNet),
    annualNet: round2(annualNet)
  };
}

export function compareAllPlatforms(opts = {}, platforms = PLATFORMS) {
  const rows = platforms.map((p) => calculatePlatformPayout(p, opts));
  let bestMorId = null;
  let bestMorNet = -1;
  for (const r of rows) {
    if (r.mor && r.netPerSale > bestMorNet) {
      bestMorNet = r.netPerSale;
      bestMorId = r.id;
    }
  }
  return { rows, bestMorId };
}

/**
 * Reverse price solver: what list price must you charge on a platform so your net take-home equals targetNetUsd?
 * price * (1 - r) - fixed = targetNet  =>  price = (targetNet + fixed) / (1 - r)
 */
export function solveRequiredPrice(platform, { targetNetUsd = 10, intlBuyerPct = 40 } = {}) {
  const target = nonNeg(targetNetUsd);
  const intlRatio = Math.min(nonNeg(intlBuyerPct), 100) / 100;
  const r = (platform.basePct + platform.intlExtraPct * intlRatio) / 100;
  if (r >= 0.99 || target === 0) return 0;
  return round2((target + platform.fixedUsd) / (1 - r));
}

export function buildMarkdownFeeTable(rows, { priceUsd, monthlyUnits, intlBuyerPct } = {}) {
  const header = [
    `### Digital Product Payout Comparison ($${Number(priceUsd).toFixed(2)} price · ${Number(monthlyUnits)} sales/mo · ${intlBuyerPct}% international buyers)`,
    '',
    '| Platform | MoR? | Fee / Sale | Net / Sale | Eff. Fee % | Monthly Net | Annual Net |',
    '| :--- | :---: | ---: | ---: | ---: | ---: | ---: |'
  ];
  const body = rows.map((r) =>
    `| ${r.name} | ${r.mor ? 'Yes' : 'No'} | $${r.feePerSale.toFixed(2)} | $${r.netPerSale.toFixed(2)} | ${r.actualFeePct.toFixed(1)}% | $${r.monthlyNet.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} | $${r.annualNet.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} |`
  );
  return [...header, ...body].join('\n');
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
