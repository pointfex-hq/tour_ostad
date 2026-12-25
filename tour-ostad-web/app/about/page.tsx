'use client';
import './story.css';
import { useLanguage } from '@/components/language-provider';
export default function AboutPage() {
  const bn = useLanguage().language === 'bn';
  return (
    <section className="page-shell">
      <div className="story-intro">
        <div className="page-heading">
          <div className="eyebrow">
            {bn ? 'ট্যুর ওস্তাদের পরিচয়' : 'Meet Tour Ostad'}
          </div>
          <h1>
            {bn ? 'স্থানীয়দের চোখে।' : 'Local knowledge.'}
            <br />
            <span style={{ color: 'var(--teal)' }}>
              {bn ? 'দিগন্তের সন্ধানে।' : 'Open horizons.'}
            </span>
          </h1>
          <p>
            {bn
              ? 'বাংলাদেশকে জানতে হলে সময় নিয়ে ঘুরতে হয়। স্থানীয় মানুষের সঙ্গে আলাপে, একসঙ্গে খাওয়ায় আর মানচিত্রে না থাকা পথেই দেশটা ধরা দেয়।'
              : 'We believe Bangladesh is best experienced slowly - through the people who live here, the food that brings everyone to a table, and the roads that do not make it onto every map.'}
          </p>
        </div>
        <div className="story-mosaic">
          {['sajek', 'sylhet', 'saint-martin'].map((place) => (
            <img key={place} src={'/assets/' + place + '-card.png'} alt="" />
          ))}
        </div>
      </div>
      <section className="story-band">
        <div className="story-art" />
        <div>
          <div className="eyebrow">
            {bn ? 'আমাদের কাছে যা জরুরি' : 'What we care about'}
          </div>
          <h2>
            {bn
              ? 'ভ্রমণ হোক মন খুলে গল্প করার মতো।'
              : 'Travel should feel like a good conversation.'}
          </h2>
          <p className="hero-copy">
            {bn
              ? 'ছোট দল, ন্যায্য দাম, স্থানীয় সঙ্গী আর নিজের মতো ঘুরে দেখার সময়। এভাবেই ভ্রমণ সাজায় ট্যুর ওস্তাদ।'
              : 'Small groups. Honest prices. Local partners. Itineraries with breathing room. That is the Tour Ostad way.'}
          </p>
        </div>
      </section>
    </section>
  );
}
