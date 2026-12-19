import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Mail, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { utilityApi } from '../../api/utility';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { COPY } from '../../content/copy';
import { contactFormSchema } from '../../utils/validators';
import { extractApiError } from '../../utils/formatters';
import { Button, Card, Input, Textarea } from '../../components/ui';

export function AboutPage() {
  useDocumentTitle('About', 'About the Lost & Found privacy-first recovery platform.');
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="text-3xl font-bold text-neutral-900">About Lost & Found</h1>
      <Card className="p-6 space-y-4 text-sm sm:text-base text-neutral-700 leading-relaxed">
        <p>
          <strong>{COPY.brand.name}</strong> is a privacy-first community platform built to centralise
          lost and found reporting and help people recover lost belongings safely.
        </p>
        <p>
          Unlike public social media posts that expose personal phone numbers, exact home addresses, or
          photos of identity documents, Lost & Found separates public item descriptions from private
          verification clues. Finders and owners verify ownership privately and communicate exclusively
          through moderated in-app messaging.
        </p>
        <div className="rounded-xl border border-secondary-200 bg-secondary-50 p-4 text-sm text-neutral-800">
          <strong>Important Disclaimer:</strong> {COPY.brand.disclaimer}
        </div>
      </Card>
    </div>
  );
}

export function HowItWorksPage() {
  useDocumentTitle('How It Works', 'Step-by-step guide to reporting, matching, claiming, and returning items safely.');
  const sections = [
    {
      title: '1. Publish a privacy-safe report',
      text: 'Choose "Report Lost" or "Report Found". Enter a clear title, category, approximate date, and broad city/area. Found reports require at least one private verification clue that only you and moderators can see.',
    },
    {
      title: '2. Automatic rule-based suggestions (unconfirmed)',
      text: 'Our deterministic matching engine compares category, keywords, colour, brand, date proximity, and broad city/area to surface unconfirmed possible matches — never using AI or leaking private clues.',
    },
    {
      title: '3. Private ownership claims & verification',
      text: 'When a member claims a found item (or offers a found item against a lost listing), they submit non-public details. The finder compares answers side-by-side with their stored private clues and may request more info, accept, or reject.',
    },
    {
      title: '4. In-app chat & dual handover confirmation',
      text: 'Accepting a claim opens a private conversation without exposing emails or phone numbers. Arrange a handover in a public, well-lit location. When both parties confirm the handover, the listing is marked Resolved.',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="text-3xl font-bold text-neutral-900">How It Works</h1>
      <div className="space-y-4">
        {sections.map((s) => (
          <Card key={s.title} className="p-6">
            <h2 className="text-lg font-bold text-neutral-900">{s.title}</h2>
            <p className="mt-2 text-sm sm:text-base text-neutral-700 leading-relaxed">{s.text}</p>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Link to="/report/lost"><Button variant="lost">Report Lost Item</Button></Link>
        <Link to="/report/found"><Button variant="found">Report Found Item</Button></Link>
      </div>
    </div>
  );
}

export function SafetyPage() {
  useDocumentTitle('Safety Guidance', 'Safe handover rules and privacy best practices.');
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-secondary-100 p-2.5 text-secondary-700">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-3xl font-bold text-neutral-900">Safety & Handover Rules</h1>
      </div>

      <Card className="p-6 space-y-4">
        <p className="text-sm sm:text-base text-neutral-700">
          Your personal safety and privacy come first. Always follow these rules when using Lost & Found:
        </p>
        <ul className="space-y-3 text-sm sm:text-base text-neutral-800">
          {COPY.rules.map((rule, i) => (
            <li key={i} className="flex items-start gap-2.5 rounded-xl bg-neutral-50 p-3.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-secondary-600 mt-0.5" aria-hidden="true" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

const FAQS = [
  { topic: 'Privacy', q: 'Are my email address and phone number ever shown publicly?', a: 'No. Your email and optional phone number are visible only to you. Other members communicate with you strictly through in-app private messaging.' },
  { topic: 'Privacy', q: 'Can I hide my display name on listings?', a: 'Yes. In Profile & Privacy Settings, disable "Show display name publicly" and your listings will display "Anonymous member".' },
  { topic: 'Privacy', q: 'What happens to GPS metadata in photos I upload?', a: 'The server re-encodes every uploaded photo and strips all EXIF metadata, including GPS coordinates, before saving.' },
  { topic: 'Privacy', q: 'Who can see my private verification clues?', a: 'Only you (the listing owner) and staff moderators reviewing a disputed claim or safety report can see private clues. Claimants never see them.' },
  { topic: 'Reporting', q: 'How long does a listing stay active?', a: 'Listings stay active for 90 days by default. You receive a reminder 7 days before expiry and can renew active or expired listings up to 3 times.' },
  { topic: 'Reporting', q: 'Why do found-item reports require a private clue?', a: 'Private clues ensure that anyone claiming a found item must prove ownership with non-public details rather than guessing from the public description.' },
  { topic: 'Matching', q: 'Are "Possible match" suggestions guaranteed?', a: 'No. Suggestions are deterministic, rule-based hints and are always labelled "unconfirmed". Always verify details through a claim.' },
  { topic: 'Claims', q: 'How does ownership verification work?', a: 'A claimant submits a statement and answers about non-public marks or contents. The finder compares these side-by-side against their private clues.' },
  { topic: 'Claims', q: 'What if my legitimate claim is rejected?', a: 'You can dispute a rejection once within 7 days by providing a reason. A moderator will review the evidence and decide.' },
  { topic: 'Claims', q: 'When is a listing marked Resolved?', a: 'A listing becomes Resolved only after a claim is accepted and both parties confirm the offline handover (or a moderator resolves after 14 days).' },
  { topic: 'Safety', q: 'What should I do if someone asks for money or a government ID photo?', a: 'Do not pay or share sensitive documents. Use the Report button on the listing, claim, or message immediately so moderators can investigate.' },
  { topic: 'Account', q: 'Can I export or deactivate my account data?', a: 'Yes. Visit Settings to download a JSON export of your profile, listings, and authored claims, or deactivate and anonymise your account.' },
];

export function HelpPage() {
  useDocumentTitle('Help & FAQ', 'Frequently asked questions about Lost & Found.');
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900">Help & Frequently Asked Questions</h1>
        <p className="mt-1 text-sm text-neutral-600">Answers to common questions about reporting, privacy, claims, and safety.</p>
      </div>

      <div className="space-y-3">
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <Card key={idx} className="overflow-hidden">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-neutral-50 cursor-pointer"
              >
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-primary-700">
                    {item.topic}
                  </span>
                  <p className="text-sm sm:text-base font-semibold text-neutral-900">{item.q}</p>
                </div>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-neutral-400 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {isOpen && (
                <div className="border-t border-neutral-100 bg-neutral-50/70 px-5 py-4 text-sm text-neutral-700 leading-relaxed">
                  {item.a}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-700">Still need assistance or want to appeal a moderation decision?</p>
        <Link to="/contact"><Button>Contact Support</Button></Link>
      </Card>
    </div>
  );
}

export function ContactPage() {
  useDocumentTitle('Contact', 'Send a message to the Lost & Found administrators.');
  const toast = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(contactFormSchema) });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await utilityApi.submitContact(values);
      toast.success('Message received. An administrator will review it.');
      setSubmitted(true);
      reset();
    } catch (err) {
      setServerError(extractApiError(err));
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-primary-100 p-2.5 text-primary-700">
          <Mail className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">Contact Administrators</h1>
          <p className="text-sm text-neutral-600">Questions, feedback, or account support inquiries.</p>
        </div>
      </div>

      <Card className="p-6">
        {submitted ? (
          <div className="space-y-4 text-center py-6">
            <h2 className="text-lg font-bold text-neutral-900">Thank you for reaching out</h2>
            <p className="text-sm text-neutral-600">Your message has been logged for our administrators.</p>
            <Button variant="secondary" onClick={() => setSubmitted(false)}>
              Send another message
            </Button>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
                {serverError}
              </div>
            )}
            <Input label="Your name" required error={errors.name?.message} {...register('name')} />
            <Input label="Email address" type="email" required error={errors.email?.message} {...register('email')} />
            <Input label="Subject" required error={errors.subject?.message} {...register('subject')} />
            <Textarea label="Message" required rows={5} error={errors.message?.message} {...register('message')} />
            <Button type="submit" loading={isSubmitting} className="w-full">
              Send Message
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}

export function TermsPage() {
  useDocumentTitle('Terms of Service', 'Terms of Service for using Lost & Found.');
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="text-3xl font-bold text-neutral-900">Terms of Service (v1.0)</h1>
      <Card className="p-6 space-y-4 text-sm text-neutral-700 leading-relaxed">
        <p><strong>1. Service Role:</strong> {COPY.brand.disclaimer}</p>
        <p><strong>2. Truthful Reporting:</strong> Members must submit honest lost and found reports, never file fraudulent claims, and never publish spam, prohibited items, or another person&apos;s sensitive data.</p>
        <p><strong>3. Moderation & Enforcement:</strong> Moderators and administrators may hide listings, resolve disputed claims, or suspend accounts that violate safety guidelines.</p>
        <p><strong>4. Data Retention:</strong> Active and resolved listings are retained for 24 months after resolution or expiry before anonymisation. Claims, messages, and audit logs are retained for 24 months post-resolution for dispute resolution.</p>
      </Card>
    </div>
  );
}

export function PrivacyPage() {
  useDocumentTitle('Privacy Policy', 'How Lost & Found collects, protects, and retains personal data.');
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="text-3xl font-bold text-neutral-900">Privacy Policy</h1>
      <Card className="p-6 space-y-4 text-sm text-neutral-700 leading-relaxed">
        <p><strong>Data Collected:</strong> Account credentials (email, hashed password), display name, optional profile fields, listings (broad city/area only — GPS coordinates are never collected), private clues, claims, and in-app messages.</p>
        <p><strong>Privacy by Design:</strong> Email addresses, phone numbers, exact location notes, and private verification clues are excluded from all public API responses. Uploaded images are re-encoded to strip EXIF/GPS metadata.</p>
        <p><strong>Retention:</strong> Notifications expire after 180 days; password reset tokens expire after 30 minutes; resolved/expired listings and dispute records are retained for 24 months.</p>
        <p><strong>Your Rights:</strong> Members can toggle public display-name visibility, disable direct inquiries, download a JSON export of their data, or deactivate and anonymise their account at any time in Settings.</p>
      </Card>
    </div>
  );
}
