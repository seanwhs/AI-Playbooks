import { Link } from 'react-router-dom';

const sections: [string, string][] = [
  ['Mission', 'AI Playbooks is a free, open-source learning hub that takes beginners to experts from "what is this?" to a small, measurable pilot. It pairs step-by-step animated lessons with industry and department playbooks, cheatsheets, labs, games, quizzes and deep dives.'],
  ['Author', 'Sean Wong is an Enterprise Architect, AI-Native Full-Stack Developer, and ACTA-certified Technical Trainer based in Singapore. He works at the intersection of agentic AI engineering and cybersecurity operations, designing secure, AI-augmented systems for high-stakes environments. Through training in Singapore and regulated industries, he helps engineers and technical leaders move from experimental AI pilots to resilient production systems.'],
  ['Licensing', 'This project is released under the MIT License (see LICENSE). Third-party packages keep their own licenses; the README lists them.'],
  ['Safety and responsible use', 'All lab data is synthetic. The content is educational and is not medical, legal, financial or employment advice. Check regulated use cases with a qualified professional, and never paste real personal or confidential data into a lab.'],
  ['Privacy', 'The site has no login, backend or tracking.'],
];

export default function AboutPage(): React.JSX.Element {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <header>
        <h1 className="text-3xl font-bold">About</h1>
        <p className="text-muted">What this platform is, who made it, and how it is licensed.</p>
      </header>
      {sections.map(([title, body]) => (
        <section key={title} className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="mb-2 text-xl font-semibold">{title}</h2>
          <p className="leading-relaxed">{body}</p>
        </section>
      ))}
      <p>
        <Link to="/basics" className="underline">Start with the basics</Link> or see the{' '}
        <a className="underline" href="https://seanwhs.github.io/Chained-AI-Enterprise-Defence/" target="_blank" rel="noreferrer">Chained AI Defense Academy</a>, a security education project by the same author.
      </p>
    </div>
  );
}
