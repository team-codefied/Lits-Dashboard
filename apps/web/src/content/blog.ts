// Blog articles (static). Add a new object to publish another post; the list and article pages are generated from this.
export type Part = { h?: string; p?: string[]; ul?: string[] };
export type Post = { slug: string; title: string; excerpt: string; category: 'News' | 'Trade tips' | 'Product guides'; date: string; cover: string; coverAlt: string; body: Part[] };

export const posts: Post[] = [
  {
    slug: 'introducing-lits', title: 'Introducing LITS: local trade search that works the way you do', category: 'News', date: '2026-12-02',
    cover: '/img/hero-about.webp', coverAlt: 'Tradespeople and suppliers using LITS',
    excerpt: 'Why we are building LITS, who it is for and what you can do with it from day one.',
    body: [
      { p: ['Anyone who has fitted out a job knows the routine: ring round three or four merchants, ask the same questions, wait for call-backs and still not be sure who has the item in stock nearby. LITS (Local Intelligent Trade Search) exists to take that legwork out of the day.'] },
      { h: 'What LITS does', p: ['LITS brings local suppliers, products and tradespeople into one place. You search for what you need, see who stocks it close to you, compare options side by side and send an enquiry straight from the app.'] },
      { h: 'Who it is for', ul: [
        'Tradespeople and trade buyers who want to find stock, compare prices and get quotations quickly.',
        'Customers who want to find trusted suppliers and products near them.',
        'Suppliers and retailers who want to show their range to local buyers and manage enquiries and orders in one dashboard.',
      ] },
      { h: 'What is in the Beta', p: ['The Beta includes supplier and product search, supplier profiles with opening hours and reviews, saved items, enquiries with quotations, orders, notifications and a supplier dashboard with analytics. We are adding to it with feedback from the trade.'] },
      { h: 'Get involved', p: ['Pre-register on this website to hear when LITS opens near you. We will share launch news, guides and tips here on the blog.'] },
    ],
  },
  {
    slug: 'compare-trade-suppliers-faster', title: 'How to compare trade suppliers without ringing round', category: 'Trade tips', date: '2026-11-25',
    cover: '/img/hero-how-it-works.webp', coverAlt: 'Comparing suppliers on a phone',
    excerpt: 'A simple checklist for comparing suppliers on price, stock, distance and service in minutes, not hours.',
    body: [
      { p: ['The cheapest price on paper is not always the cheapest job. Time lost driving to the wrong branch or waiting for a callback costs money too. Use this checklist when you compare suppliers.'] },
      { h: '1. Check stock before you drive', p: ['Look for a clear in-stock status and the quantity available. If a supplier does not show it, send an enquiry and ask before you set off.'] },
      { h: '2. Compare the full cost', ul: ['Unit price and any trade or bulk discount.', 'Whether the price includes or excludes VAT.', 'Delivery charges, minimum order and lead time against the cost of collecting.'] },
      { h: '3. Think about distance and opening hours', p: ['A supplier five minutes away that closes at 5pm can be worth more than a cheaper one across town. Check today’s opening hours, not just the address.'] },
      { h: '4. Read the reviews', p: ['Look for patterns, such as repeated comments about stock accuracy or helpful counter staff, rather than a single rating.'] },
      { h: '5. Ask for a quotation for bigger orders', p: ['For larger or mixed orders, send one enquiry with the whole list and compare the quotations side by side. Keeping the conversation in one place also gives you a record to refer back to.'] },
    ],
  },
  {
    slug: 'choosing-twin-and-earth-cable', title: 'Choosing twin & earth cable: a quick guide to sizes', category: 'Product guides', date: '2026-11-18',
    cover: '/img/hero-features.webp', coverAlt: 'Search results for electrical cable',
    excerpt: 'What the common cable sizes are generally used for, and what to check before you buy.',
    body: [
      { p: ['Twin & earth is the standard flat cable for fixed wiring in homes across the UK. It is sold in different cross-sectional sizes, and the right one depends on the circuit, so it is worth knowing the basics before you order.'] },
      { h: 'Common sizes and typical uses', ul: [
        '1.0mm² and 1.5mm²: most often used for lighting circuits.',
        '2.5mm²: commonly used for socket outlet circuits.',
        '4mm² and 6mm²: used for higher-load circuits, such as cookers and some larger appliances.',
        '10mm² and above: commonly specified for electric showers and long or heavy-duty runs.',
      ] },
      { h: 'What decides the size', p: ['The correct cable size depends on the current the circuit will carry, the length of the run, how the cable is installed (for example clipped to a surface, in insulation or buried in a wall) and the rating of the protective device. Longer runs may need a larger size to limit voltage drop.'] },
      { h: 'Before you buy', ul: ['Check the cable is marked with its size and the standard it meets.', 'Work out the length you need and add a margin for routing.', 'Compare drum lengths: 50m and 100m drums often work out cheaper per metre than cut lengths.', 'Ask the supplier about colour and sheath options if the cable will be visible.'] },
      { p: ['This guide is general information only. Circuit design must follow BS 7671 and the work should be carried out and checked by a qualified electrician.'] },
    ],
  },
  {
    slug: 'questions-before-bulk-ordering', title: 'Five questions to ask before you order materials in bulk', category: 'Trade tips', date: '2026-11-10',
    cover: '/img/story-about.webp', coverAlt: 'Materials being loaded for a job',
    excerpt: 'Avoid surprises on big orders with five questions to put to your supplier first.',
    body: [
      { p: ['Large orders can save money, but only if the details are right. Ask these questions before you commit.'] },
      { h: '1. Is the full quantity in stock?', p: ['Partial deliveries can leave a job waiting. Confirm the whole order is available, or agree dates for the rest.'] },
      { h: '2. What is the lead time?', p: ['Ask when the goods can be collected or delivered, and whether you can book a delivery slot that suits the site.'] },
      { h: '3. Is there a bulk or trade discount?', p: ['Ask what price you would get at your quantity, and whether it holds if you split the order across several deliveries.'] },
      { h: '4. What are the return terms?', p: ['Find out whether unused, unopened items can be returned, any restocking fee, and how long you have.'] },
      { h: '5. Can you get it in writing?', p: ['Ask for a quotation listing items, quantities, prices, VAT and delivery. It protects both sides and makes the order easy to check when it arrives.'] },
    ],
  },
  {
    slug: 'what-the-verified-badge-means', title: 'What the LITS verified badge means', category: 'News', date: '2026-11-03',
    cover: '/img/hero-customers.webp', coverAlt: 'A verified supplier profile',
    excerpt: 'How suppliers earn the verified badge and what it does and does not tell you.',
    body: [
      { p: ['When you browse suppliers on LITS you will see some with a verified badge. Here is what it means.'] },
      { h: 'How a supplier is verified', p: ['A supplier submits business documents through the app. The LITS team reviews them and, if everything checks out, grants the badge. Suppliers who have not been through this step are listed without it.'] },
      { h: 'What it tells you', ul: ['The business has provided documents that we have reviewed.', 'There is a real business and contact point behind the profile.'] },
      { h: 'What it does not tell you', p: ['The badge is not a guarantee of product quality, price or service. Use it alongside reviews, opening hours, stock information and your own judgement, and always check the details of an order with the supplier.'] },
      { h: 'Verification for suppliers', p: ['If you run a supplier or retail business, you can submit your documents from your business profile in the app. Verified businesses stand out in search results and build trust with new customers.'] },
    ],
  },
  {
    slug: 'build-a-stronger-supplier-profile', title: 'Six ways to build a stronger supplier profile on LITS', category: 'Trade tips', date: '2026-10-27',
    cover: '/img/hero-tradespeople.webp', coverAlt: 'A supplier managing enquiries on their dashboard',
    excerpt: 'Small changes to your profile and listings that help local buyers choose you.',
    body: [
      { p: ['Buyers decide quickly. These six habits help your business stand out when they search.'] },
      { h: '1. Complete your profile', p: ['Add your logo, a short description, your address and accurate opening hours so buyers know where you are and when you are open.'] },
      { h: '2. Use clear product photos', p: ['Show the whole product on a plain background. Add several images where it helps, such as the packaging or a close-up.'] },
      { h: '3. Keep stock and prices current', p: ['Update stock levels so buyers do not turn up to find an item gone. Accurate prices mean fewer back-and-forth messages.'] },
      { h: '4. Reply to enquiries quickly', p: ['A fast, helpful reply is often what wins the sale. Send a quotation with a clear price, delivery option and how long it is valid.'] },
      { h: '5. Get verified', p: ['Submit your business documents for review and earn the verified badge.'] },
      { h: '6. Check your analytics', p: ['Use the Analytics screen to see which products get the most enquiries, where your buyers are based and how many enquiries become orders, then focus your stock and effort accordingly.'] },
    ],
  },
];

export const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const readMins = (p: Post) => Math.max(1, Math.round(p.body.flatMap((b) => [...(b.p ?? []), ...(b.ul ?? [])]).join(' ').split(/\s+/).length / 200));
