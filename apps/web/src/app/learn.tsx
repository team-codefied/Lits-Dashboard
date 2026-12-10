import { For } from 'solid-js';
import { Search, BookOpen, Lightbulb, Headphones, Users, ArrowRight, Clock, PlayCircle, Play, FileText, MessageSquareMore, Download, BookOpenText } from 'lucide-solid';
import Logo from '../components/Logo';

import { toast } from '../lib/ui';
import { BellButton } from './chrome';

/**
 * Community Learn (supplier hub) from the design. The learning content itself is not built yet, so course and resource
 * buttons say so instead of pretending; Expert Support opens an email to the support mailbox.
 */
const soon = () => toast('Learning content is coming soon');

export function Learn() {
  const tiles = [
    { icon: BookOpen, t: 'Video Tutorials', s: 'Step-by-step guides', go: soon },
    { icon: Lightbulb, t: 'Best Practices', s: 'Pro tips & strategies', go: soon },
    { icon: Headphones, t: 'Expert Support', s: 'Get help from our team', go: () => { location.href = 'mailto:support@lits.example?subject=Supplier%20support'; } },
    { icon: Users, t: 'Community', s: 'Learn together', go: soon },
  ];
  const courses = [
    { img: 'course-1', level: 'Beginner', tone: 'bg-brand-100', dot: 'bg-brand-500', title: 'Getting Started as a Supplier', mins: 20, lessons: 12, progress: 0 },
    { img: 'course-2', level: 'Intermediate', tone: 'bg-green-50 text-green-700', dot: 'bg-green-500', title: 'Pricing Strategies for Success', mins: 30, lessons: 15, progress: 0 },
  ];
  const resources = [
    { icon: FileText, t: 'Supplier Success Guide', s: 'A complete guide to grow your business', a: 'Download', ai: Download },
    { icon: Play, t: 'Platform Walkthrough Video', s: 'Learn how to use the supplier dashboard', a: 'Watch', ai: PlayCircle },
    { icon: MessageSquareMore, t: 'FAQs for Suppliers', s: 'Find answers to common questions', a: 'Read FAQs', ai: BookOpenText },
  ];
  return (
    <div class="bg-[#f7f8fa] pb-4">
      <header class="flex items-center gap-3 px-4 pb-3 pt-4 safe-top"><Logo size={28} tagline={false} /><div class="min-w-0 flex-1"><h1 class="truncate text-xl font-bold">Community Learn</h1><p class="truncate text-sm">Learn. Grow. Succeed Together.</p></div><button class="grid size-11 place-items-center rounded-full bg-white shadow-sm" onClick={soon} aria-label="Search lessons"><Search size={21} /></button><BellButton /></header>
      <div class="space-y-4 px-4">
        <section class="relative overflow-hidden rounded-2xl bg-gradient-to-r from-navy-900 via-[#2c3b78] to-[#b9c3f5] p-4 text-white">
          <img src="/img/app/learn-hero.webp" alt="" class="absolute -right-2 top-1 h-[92%] w-auto object-contain" style="-webkit-mask-image:radial-gradient(closest-side,#000 75%,transparent);mask-image:radial-gradient(closest-side,#000 75%,transparent)" />
          <div class="relative max-w-[62%]"><h2 class="text-[1.45rem] font-extrabold leading-tight">Master Your Supplier Business</h2><p class="mt-2 text-[0.8125rem] leading-snug text-white/90">Access helpful guides, expert tips, and video tutorials to grow your business on LiTS.</p>
            <div class="mt-3 flex items-center gap-3"><button class="rounded-full bg-brand-500 px-4 py-2 text-sm font-bold text-navy-900" onClick={soon}>Browse Learning Hub</button><button class="flex items-center gap-1.5 text-sm" onClick={soon}><PlayCircle size={22} />Watch Intro</button></div></div>
        </section>
        <div class="grid grid-cols-4 gap-2"><For each={tiles}>{(x) => <button class="flex flex-col items-center gap-1 rounded-2xl bg-white p-2 py-3 text-center shadow-sm" onClick={x.go}><x.icon size={28} stroke-width={1.7} /><b class="text-[0.75rem] leading-tight">{x.t}</b><span class="text-[0.6563rem] leading-tight text-slate-500">{x.s}</span></button>}</For></div>
        <div class="flex items-center justify-between"><h2 class="text-[1.35rem] font-extrabold">Featured Courses</h2><button class="flex items-center gap-1 font-medium text-blue-600" onClick={soon}>View All <ArrowRight size={18} /></button></div>
        <div class="grid grid-cols-2 gap-3"><For each={courses}>{(c) => (
          <article class="relative overflow-hidden rounded-2xl bg-white p-3 shadow-sm">
            <img src={`/img/app/${c.img}.webp`} alt="" class="absolute right-0 top-3 h-24 w-auto opacity-95" />
            <span class={`relative inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.6875rem] font-medium ${c.tone}`}><span class={`size-2 rounded-full ${c.dot}`} />{c.level}</span>
            <h3 class="relative mt-2 max-w-[70%] font-bold leading-tight">{c.title}</h3>
            <p class="relative mt-2 flex items-center gap-2 text-[0.6875rem] text-slate-600"><span class="flex items-center gap-0.5"><Clock size={13} />{c.mins} mins</span><span class="flex items-center gap-0.5"><PlayCircle size={13} class="text-blue-600" />{c.lessons} lessons</span></p>
            <div class="mt-3 h-1.5 rounded-full bg-slate-100"><div class="h-1.5 rounded-full bg-brand-500" style={{ width: `${Math.max(c.progress, 18)}%` }} /></div>
            <p class="mt-1 text-center text-[0.6875rem] text-slate-500">{c.progress ? `${c.progress}% Complete` : 'Not Started'}</p>
            <button class={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold ${c.progress ? 'bg-brand-500' : 'border border-navy-900'}`} onClick={soon}>{c.progress ? 'Continue Learning' : <><PlayCircle size={16} />Start Course</>}</button>
          </article>)}</For></div>
        <div class="flex items-center justify-between"><h2 class="text-[1.35rem] font-extrabold">Popular Resources</h2><button class="flex items-center gap-1 font-medium text-blue-600" onClick={soon}>View All <ArrowRight size={18} /></button></div>
        <ul class="space-y-2"><For each={resources}>{(r) => <li class="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm"><span class="grid size-12 shrink-0 place-items-center rounded-full bg-slate-100"><r.icon size={22} /></span><span class="min-w-0 flex-1"><b class="block truncate text-[0.9375rem]">{r.t}</b><span class="block truncate text-xs text-slate-500">{r.s}</span></span><button class="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-medium" onClick={soon}><r.ai size={15} />{r.a}</button></li>}</For></ul>
        <section class="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-100 to-[#fff3d6] p-4"><Users size={40} class="shrink-0 fill-navy-900 text-navy-900" /><div class="min-w-0 flex-1"><h2 class="font-extrabold leading-tight">Join Our Supplier Community</h2><p class="text-xs text-slate-700">Connect with other suppliers, share insights, and grow together.</p></div><button class="flex shrink-0 items-center gap-1 rounded-full bg-navy-950 px-3.5 py-2 text-sm font-medium text-white" onClick={soon}>Join Now <ArrowRight size={16} /></button></section>
      </div>
    </div>
  );
}
