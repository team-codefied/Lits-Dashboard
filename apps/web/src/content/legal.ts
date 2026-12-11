// Legal copy for the website. Written for the LITS Beta; it describes what the product actually does today.
// It is a sound starting point but must be reviewed by the client's solicitor before public launch.
import { CONTACT_EMAIL } from '../site';

export type Block = { h: string; p?: string[]; ul?: string[] };
export type Doc = { title: string; intro: string; blocks: Block[] };

const contact = CONTACT_EMAIL
  ? `Email us at ${CONTACT_EMAIL}.`
  : 'Use the contact details published on the LITS website or in the LITS app.';

export const legal: Record<'privacy' | 'terms' | 'cookies', Doc> = {
  privacy: {
    title: 'Privacy Policy',
    intro: 'This policy explains what personal information LITS (Local Intelligent Trade Search) collects, why we collect it, who we share it with and the rights you have over it. It applies to the LITS website, the LITS mobile app and the LITS web app.',
    blocks: [
      { h: '1. Who we are', p: ['LITS operates a platform that helps people find, compare and contact local trade suppliers, retailers and tradespeople. For the personal information described in this policy, LITS is the data controller under UK data protection law (UK GDPR and the Data Protection Act 2018).'] },
      { h: '2. What we collect', p: ['We collect only what we need to run the service:'], ul: [
        'Account details: your name, email address, password (stored only as a one-way hash, never in readable form), phone number if you give one, your role (customer, tradesperson, supplier or retailer) and your city.',
        'Business details, if you register as a supplier or retailer: business name, address, opening hours, description, logo and photos, and any documents you upload to be verified.',
        'Activity in the app: enquiries and messages you send or receive, quotations, orders, reviews, saved suppliers and products, and notifications.',
        'Location: your approximate or precise device location, only if you allow it, so we can show suppliers and products near you. You can refuse or withdraw permission in your device settings and still use the app.',
        'Pre-registration: the email address and interest (customer or tradesperson) you enter on the website to hear about launch.',
        'Technical data: sign-in sessions, security logs, IP address, device and browser type, used to keep the service secure and working.',
      ] },
      { h: '3. How and why we use it', p: ['We use your information to:'], ul: [
        'create and secure your account and verify your email address (contract);',
        'connect customers with suppliers, deliver enquiries, quotations and orders, and show relevant nearby results (contract);',
        'send service messages such as verification codes, enquiry replies and order updates (contract);',
        'review businesses and documents for the verified badge, moderate content and prevent fraud or misuse (legitimate interests);',
        'maintain and improve the service and fix problems (legitimate interests);',
        'send launch updates to people who pre-registered (consent, which you can withdraw at any time);',
        'meet our legal obligations.',
      ] },
      { h: '4. Who we share it with', p: ['We do not sell your personal information. We share it only as follows:'], ul: [
        'Other users, as needed for the service: when you send an enquiry, the supplier receives your name, message and the contact details you provide. Business profiles, products and reviews you publish are visible to other users. Reviews show your name.',
        'Service providers who work for us under contract, such as hosting and database providers, email delivery services and map providers. They may only use the data to provide their service to us.',
        'Authorities or advisers where the law requires it, or to protect the rights, safety and property of LITS and its users.',
      ] },
      { h: '5. International transfers', p: ['Some of our providers may process data outside the UK. Where they do, we rely on safeguards recognised by UK law, such as the UK adequacy regulations or standard contractual clauses.'] },
      { h: '6. How long we keep it', p: ['We keep account information while your account is open. If you ask us to delete your account we remove or anonymise your personal information, except records we must keep for legal, accounting or fraud-prevention reasons (for example order records) and content that has to remain for the other party to an enquiry or order. Pre-registration emails are kept until you unsubscribe or launch updates end. Security logs are kept for a limited period.'] },
      { h: '7. How we protect it', p: ['Passwords are hashed, connections to the service are encrypted, access to administration tools is restricted to authorised LITS staff and administrator actions are logged. No online service is completely secure, so please choose a strong, unique password and tell us straight away if you think your account has been accessed.'] },
      { h: '8. Your rights', p: ['You have the right to access your personal information, correct it, ask us to delete it, restrict or object to how we use it, receive a portable copy, and withdraw consent where we rely on it. You can edit most details in your profile. For anything else, ' + contact.charAt(0).toLowerCase() + contact.slice(1), 'If you are unhappy with how we handle your information you can complain to the Information Commissioner’s Office at ico.org.uk. We would appreciate the chance to put things right first.'] },
      { h: '9. Children', p: ['LITS is intended for people aged 18 and over and for businesses. We do not knowingly collect information from children.'] },
      { h: '10. Changes to this policy', p: ['We may update this policy as the service develops. The date at the top shows when it was last changed, and we will tell registered users about significant changes.'] },
      { h: '11. Contact', p: ['For questions about this policy or your information: ' + contact] },
    ],
  },

  terms: {
    title: 'Terms & Conditions',
    intro: 'These terms apply when you use the LITS website, mobile app and web app. By creating an account or using LITS you agree to them. Please read them carefully.',
    blocks: [
      { h: '1. About LITS', p: ['LITS (Local Intelligent Trade Search) is an online platform that helps customers, tradespeople and trade buyers find, compare and contact local suppliers, retailers and tradespeople, send enquiries and receive quotations. LITS is a marketplace for introductions and enquiries. We are not a party to any agreement made between users, and we do not sell, supply or deliver the goods or services listed.'] },
      { h: '2. Your account', ul: [
        'You must be 18 or over, or a business, and give accurate information when you register.',
        'You are responsible for keeping your password confidential and for activity on your account. Tell us promptly if you suspect misuse.',
        'You may hold one account for each role you genuinely have. Do not impersonate another person or business.',
        'We may suspend or close accounts that break these terms or put other users or the platform at risk.',
      ] },
      { h: '3. Using LITS', p: ['You agree not to:'], ul: [
        'post anything false, misleading, unlawful, offensive or that infringes someone else’s rights;',
        'use LITS to send spam or unsolicited promotions, or to harvest other users’ details;',
        'try to gain unauthorised access to the platform, interfere with its operation or reverse engineer it;',
        'post fake reviews or manipulate ratings, rankings or the verified badge.',
      ] },
      { h: '4. Suppliers and retailers', p: ['If you list a business or products on LITS you confirm that you have the right to do so and that the information, prices, images and stock levels you provide are accurate and kept up to date. Quotations you send are your own offers and you are responsible for honouring them and for complying with consumer, trading, tax and safety law. Listings and business documents may be reviewed, and we may reject, remove or suspend a listing that breaches these terms or the law.'] },
      { h: '5. Customers and buyers', p: ['Enquiries, quotations and orders recorded on LITS are arrangements between you and the supplier. Check product details, availability, delivery and returns with the supplier before you accept a quotation. Prices shown on LITS are set by suppliers and may change. During the Beta, LITS does not take payment for goods; any payment is arranged directly between you and the supplier.'] },
      { h: '6. Verified badge, ratings and reviews', p: ['The verified badge means a supplier has submitted documents we have reviewed. It is not a guarantee of quality, safety or performance. Reviews reflect the opinions of their authors, not LITS. You may only review a business you have dealt with through LITS, and reviews must be honest and lawful.'] },
      { h: '7. Your content', p: ['You keep ownership of the content you post, such as photos, descriptions, messages and reviews. You give LITS a non-exclusive, worldwide, royalty-free licence to host, display and use it to operate and promote the service. You confirm you have the rights needed to give that licence.'] },
      { h: '8. Our content and intellectual property', p: ['The LITS name, logo, design, software and the content we create belong to LITS or its licensors. You may use them only to use the service as intended.'] },
      { h: '9. Availability and changes', p: ['LITS is currently in a Beta phase. We work to keep the service available but do not promise it will be uninterrupted or error free, and features may change or be withdrawn. We may update these terms; continued use after a change means you accept the new terms.'] },
      { h: '10. Our liability', p: ['Nothing in these terms limits liability that cannot be limited by law, including for death or personal injury caused by negligence, or for fraud. Subject to that, LITS is not responsible for the goods, services, quotations, prices, conduct or reliability of suppliers or other users, or for losses that were not reasonably foreseeable. Where we are found liable to you, our total liability is limited to the greater of £100 and the fees you have paid to LITS in the previous 12 months. If you are a consumer, your statutory rights are not affected.'] },
      { h: '11. Ending your account', p: ['You can stop using LITS and ask us to close your account at any time. We may suspend or end access if you break these terms. Sections that by their nature should continue, such as those on content, liability and governing law, will continue after your account ends.'] },
      { h: '12. Governing law', p: ['These terms are governed by the law of England and Wales. Disputes are subject to the courts of England and Wales, although if you are a consumer living elsewhere in the UK you may also use the courts of your home nation.'] },
      { h: '13. Contact', p: ['Questions about these terms: ' + contact] },
    ],
  },

  cookies: {
    title: 'Cookie Policy',
    intro: 'This policy explains how LITS uses cookies and similar technologies, such as your browser’s local storage, on the website, web app and mobile app.',
    blocks: [
      { h: '1. What are cookies?', p: ['Cookies are small files a website saves on your device. Similar technologies, such as local storage, let a site or app remember information in your browser or app.'] },
      { h: '2. What we use', ul: [
        'Strictly necessary storage: when you sign in to the LITS app or admin console, your sign-in session and a few preferences are kept in your browser’s local storage so you stay signed in. This is essential for the service and does not need consent.',
        'No advertising or tracking cookies: the LITS public website does not set analytics, advertising or tracking cookies.',
      ] },
      { h: '3. Third-party services', p: ['Some features load content from other providers. For example, the supplier map loads map tiles from OpenStreetMap, which receives your IP address in order to send the images, and our hosting providers keep standard server logs. These providers have their own privacy policies. If we add analytics or marketing tools in future we will update this policy and ask for your consent first where the law requires it.'] },
      { h: '4. Managing storage', p: ['You can clear cookies and local storage in your browser settings, or sign out in the app. Clearing local storage signs you out. Blocking all storage will stop sign-in from working.'] },
      { h: '5. More information', p: ['See our Privacy Policy to understand how we handle personal information. Questions about this policy: ' + contact] },
    ],
  },
};
