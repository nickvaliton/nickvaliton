// Site-wide settings and the Person/ProfilePage structured data.
// When Nick's title or role changes, update it here and in the home page copy
// (src/pages/index.astro) in the same PR.

export const SITE = {
  name: 'Nick Valiton',
  url: 'https://nickvaliton.com',
  productionHost: 'nickvaliton.com',
  lang: 'en',
  locale: 'en_US',
  // GA4 measurement ID (G-XXXXXXXXXX). Empty = no analytics tag on the page.
  // Loads only on the production hostname, so previews and local dev are not counted.
  ga4: 'G-5SP2BFLTEY',
  // Default social share image (kept at its original URL in public/).
  ogImage: 'https://nickvaliton.com/headshot.jpg',
};

export const PERSON_ID = `${SITE.url}/#person`;

export const person = {
  '@type': 'Person',
  '@id': PERSON_ID,
  name: 'Nick Valiton',
  givenName: 'Nick',
  familyName: 'Valiton',
  jobTitle: 'Associate Director, SEO & Agency Growth',
  description:
    'SEO and AI search strategist with 6+ years of experience helping enterprise clients and growing brands earn visibility across traditional search and AI answer engines like Google AI Overviews and ChatGPT. Author of two industry eBooks on AI in SEO.',
  url: 'https://nickvaliton.com/',
  image: 'https://nickvaliton.com/headshot.jpg',
  email: 'nickvaliton@gmail.com',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Cambridge',
    addressRegion: 'MA',
    addressCountry: 'US',
  },
  sameAs: ['https://linkedin.com/in/nick-valiton', 'https://lighthousenewengland.com'],
  worksFor: {
    '@type': 'Organization',
    name: 'Synapse SEM',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Boston',
      addressRegion: 'MA',
      addressCountry: 'US',
    },
  },
  knowsAbout: [
    'AI Search',
    'Answer Engine Optimization',
    'Generative Engine Optimization',
    'AI Search Measurement',
    'AI Overviews',
    'Search Engine Optimization',
    'Content Strategy',
    'Agency Growth',
    'Business Development',
    'Technical SEO',
    'Local SEO',
  ],
};

export const profilePage = {
  '@type': 'ProfilePage',
  '@id': `${SITE.url}/#webpage`,
  url: 'https://nickvaliton.com/',
  name: 'Nick Valiton: Associate Director, SEO & Agency Growth',
  description:
    'Nick Valiton is an Associate Director of SEO & Agency Growth based in Cambridge, MA, specializing in organic growth, AI search, business development, and content strategy.',
  inLanguage: 'en-US',
  mainEntity: { '@id': PERSON_ID },
};

export const graph = (...nodes: object[]) => ({
  '@context': 'https://schema.org',
  '@graph': nodes,
});
