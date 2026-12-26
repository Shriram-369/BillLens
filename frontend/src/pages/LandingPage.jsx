import { BadgeCheck } from 'lucide-react';
import AnnotatedSample from '../components/AnnotatedSample';
import React from 'react';
import { Link } from 'react-router-dom';
import { FileSearch, CopyCheck, Scale, FileText, Lock, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="bg-slate-50">
      <section className="hero-bg border-b border-slate-200">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-700/20 bg-white px-3.5 py-1 text-xs font-semibold text-teal-700">
              <BadgeCheck className="h-4 w-4" aria-hidden="true" /> Preliminary medical bill review
            </span>
            <h1 className="mt-5 text-4xl leading-[1.08] text-navy-900 sm:text-6xl">
              Your medical bill deserves a <em className="text-teal-700">second look.</em>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
              Upload a hospital bill. BillLens finds repeated charges, items missing from your records and
              prices worth questioning, then tells you what to ask, in plain language.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/analyze"
                className="lift inline-flex items-center gap-2 rounded-full bg-navy-900 px-7 py-3.5 text-sm font-semibold text-white shadow-sm"
              >
                Analyze Your Bill <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center rounded-full border border-slate-300 bg-white px-7 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                How It Works
              </a>
              <Link className="text-sm font-semibold text-teal-700 hover:underline" to="/medicines">
                Find a medicine
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              <li>Never accuses, only flags to verify</li>
              <li>Every price shows its source</li>
              <li>Optional Hindi and Marathi explanations</li>
            </ul>
          </div>
          <AnnotatedSample />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: CopyCheck,
              title: 'Duplicate Charge Checks',
              desc: 'Flags repeated tests, medicines, or services with identical rates for date-wise verification.',
            },
            {
              icon: FileSearch,
              title: 'Discharge Verification',
              desc: 'Cross-checks billed procedures and diagnostics against your uploaded discharge summary.',
            },
            {
              icon: Scale,
              title: 'Reference Benchmarks',
              desc: 'Compares consumables and items against transparent, applicability-aware reference datasets.',
            },
            {
              icon: FileText,
              title: 'Clarification Letters & PDF',
              desc: 'Generates respectful billing clarification letters and structured audit reports.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-navy-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-bold text-navy-900">
            How BillLens Works in 3 Simple Steps
          </h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Upload & Extract',
                desc: 'Upload your hospital bill and discharge summary (PDF, JPG, or PNG). Review the extracted charges before starting the audit. Gemini is optional.',
              },
              {
                step: '02',
                title: 'Review & Audit',
                desc: 'Verify extracted numbers before our deterministic rule engine checks arithmetic, duplicates, documentation, and benchmarks.',
              },
              {
                step: '03',
                title: 'Understand & Clarify',
                desc: 'Read patient-friendly explanations, download your PDF audit report, and prepare a polite clarification letter.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-slate-200 bg-slate-50 p-6">
                <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Step {item.step}
                </span>
                <h3 className="mt-2 text-lg font-bold text-navy-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="privacy" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-navy-900 p-8 text-white sm:p-10">
          <div className="flex items-center gap-3">
            <Lock className="h-6 w-6 text-teal-400" />
            <h2 className="text-xl font-bold">Privacy-First & Transparent by Design</h2>
          </div>
          <div className="mt-5 grid gap-4 text-sm text-slate-300 sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
              <span>
                Originals are retained for evidence under the server’s retention settings. Delete your audit
                to remove stored records.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
              <span>
                BillLens never accuses hospitals of fraud — every finding is framed for polite verification.
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
