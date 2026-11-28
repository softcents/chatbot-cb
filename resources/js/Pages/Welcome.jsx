import { useState, useEffect } from 'react';
import { Link } from '@inertiajs/react';
import LandingLayout from '@/Layouts/LandingLayout';
import SeoHead from '@/Components/SeoHead';

export default function Welcome({ auth, canLogin, canRegister, landing = {}, plans = [] }) {
    const [videoModalOpen, setVideoModalOpen] = useState(false);
    const [faqOpen, setFaqOpen] = useState(0);
    const [isYearly, setIsYearly] = useState(false);

    // ── Animated Typewriter for Hero ──
    const rotatingWords = [
        'WhatsApp Cloud API & Web',
        'Facebook Messenger & Instagram',
        'WebRTC Voice & Cloud PBX',
        'AI Chatbot & Smart Auto-Reply',
        'Multi-Channel Broadcast Campaigns',
    ];
    const [wordIndex, setWordIndex] = useState(0);
    const [text, setText] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        const currentWord = rotatingWords[wordIndex];
        const updateSpeed = isDeleting ? 30 : 70;

        const timer = setTimeout(() => {
            if (!isDeleting) {
                setText(currentWord.substring(0, text.length + 1));
                if (text === currentWord) {
                    setTimeout(() => setIsDeleting(true), 1800);
                }
            } else {
                setText(currentWord.substring(0, text.length - 1));
                if (text === '') {
                    setIsDeleting(false);
                    setWordIndex((prev) => (prev + 1) % rotatingWords.length);
                }
            }
        }, updateSpeed);

        return () => clearTimeout(timer);
    }, [text, isDeleting, wordIndex]);

    // ── Connect360 Pricing Plans ──
    const defaultPlans = [
        {
            id: 1,
            name: 'Starter',
            badge: 'Startup & Small Teams',
            monthly_price: 0,
            yearly_price: 0,
            price_label: 'Free',
            is_featured: false,
            limits: {
                agents: '2 Inbox Agents',
                channels: '1 WhatsApp + Messenger + IG',
                voice: 'WebRTC Browser Calling',
                ai: '1 AI Chatbot / 100K Tokens',
            },
            features: [
                'Unified Omnichannel Inbox',
                '1 WhatsApp Account (QR / Cloud API)',
                'Facebook Messenger & Instagram DM',
                'WebRTC 1-Click Browser Audio Calls',
                'Up to 1,000 Messages / Month',
                'Contact Management & Tagging',
                'Basic Auto-Replies & Welcome Messages',
                'Standard Email Support',
            ],
        },
        {
            id: 2,
            name: 'Pro',
            badge: 'Most Popular',
            monthly_price: 29,
            yearly_price: 290,
            price_label: isYearly ? '$290' : '$29',
            is_featured: true,
            limits: {
                agents: '10 Inbox Agents',
                channels: '3 WhatsApp + Messenger + IG',
                voice: 'FreeSWITCH PBX + 5 Extensions',
                ai: '5 AI Chatbots / 2M Tokens',
            },
            features: [
                'Everything in Starter',
                'Up to 10 Team Members / Agents',
                '3 WhatsApp Business Numbers',
                'Cloud PBX Extensions, IVR & Ring Groups',
                'Simultaneous Inbound Calling to all Agents',
                '20,000 Messages & Broadcast Campaigns',
                '5 Custom AI Chatbots & Flow Automation',
                'Kanban Sales Pipeline & Lead Scoring',
                'E-commerce Integration (Shopify, Woo)',
                'Priority 24/7 Support',
            ],
        },
        {
            id: 3,
            name: 'Business',
            badge: 'Scale & Enterprise',
            monthly_price: 99,
            yearly_price: 990,
            price_label: isYearly ? '$990' : '$99',
            is_featured: false,
            limits: {
                agents: 'Unlimited Agents',
                channels: 'Unlimited WhatsApp & Socials',
                voice: 'Full PBX + DID SIP Trunk',
                ai: 'Unlimited AI & Custom Flows',
            },
            features: [
                'Unlimited Agents & Extensions',
                'Unlimited WhatsApp & Social Channels',
                'Dedicated DID SIP Trunks & Call Recording',
                'Advanced Multi-Tier IVR & Auto-Attendant',
                'Unlimited Broadcast Campaigns',
                'Enterprise AI Agent with Document Training',
                'Full REST API & Real-time Webhooks',
                'White-Label Branding & Custom Domain',
                '99.99% SLA Uptime Guarantee',
                'Dedicated Account Manager',
            ],
        },
    ];

    const displayPlans = plans && plans.length > 0
        ? plans.map((p, idx) => ({
            id: p.id,
            name: p.name,
            badge: p.is_featured ? 'Most Popular' : (idx === 0 ? 'Starter' : 'Enterprise'),
            monthly_price: p.price_monthly,
            yearly_price: p.price_yearly,
            price_label: isYearly
                ? (p.price_yearly === 0 ? 'Free' : `$${p.price_yearly}`)
                : (p.price_monthly === 0 ? 'Free' : `$${p.price_monthly}`),
            is_featured: p.is_featured,
            limits: {
                agents: idx === 0 ? '2 Agents' : (idx === 1 ? '10 Agents' : 'Unlimited Agents'),
                channels: idx === 0 ? '1 WhatsApp + Socials' : (idx === 1 ? '3 WhatsApp + Socials' : 'Unlimited Channels'),
                voice: 'WebRTC PBX Voice Calling',
                ai: idx === 0 ? 'Basic AI Bot' : (idx === 1 ? '5 AI Chatbots' : 'Enterprise AI'),
            },
            features: p.features && p.features.length > 0 ? p.features : defaultPlans[Math.min(idx, defaultPlans.length - 1)].features,
        }))
        : defaultPlans;

    const faqs = [
        {
            q: 'কানেক্ট৩৬০ ওমনিচ্যানেল সিআরএম কীভাবে কাজ করে?',
            a: 'কানেক্ট৩৬০ একটি সম্পূর্ণ ক্লাউড কমিউনিকেশন প্ল্যাটফর্ম। এর মাধ্যমে আপনি আপনার ব্যবসার হোয়াটসঅ্যাপ (মেটা ক্লাউড এপিআই বা ওয়েব সেশন), ফেসবুক পেজ মেসেঞ্জার, ইনস্টাগ্রাম ডিএম, ওয়েব চ্যাট এবং ক্লাউড ফোন কল একটি সিঙ্গেল ইউনিফাইড ইনবক্সে পেয়ে যাবেন। আপনার টিমের একাধিক এজেন্ট একসাথে কাস্টমারদের সাথে চ্যাট করতে এবং কল রিসিভ করতে পারবেন।',
        },
        {
            q: 'ফেসবুক মেসেঞ্জার ও হোয়াটসঅ্যাপ থেকে কি সরাসরি কল রিসিভ ও ডায়াল করা যাবে?',
            a: 'হ্যাঁ, কানেক্ট৩৬০-এ রয়েছে ফ্রি-সুইচ পাওয়ার্ড ক্লাউড পিবিএক্স। যখন কোনো গ্রাহক আপনার ফেসবুক পেজে মেসেঞ্জার কল দেয় অথবা আপনার ডিআইডি নম্বরে কল করে, তখন আপনার ব্রাউজারে ডায়ালারটি স্বয়ংক্রিয়ভাবে রিং হতে থাকে। এজেন্টরা হেডসেট দিয়ে ১-ক্লিকেই কল রিসিভ করতে পারেন এবং গ্রাহককে সরাসরি আউটবাউন্ড কলও করতে পারেন।',
        },
        {
            q: 'একাধিক এজেন্ট বা টিম মেম্বার কি একই নম্বরে একসাথে কাজ করতে পারবে?',
            a: 'হ্যাঁ, কানেক্ট৩৬০ এর অন্যতম বড় সুবিধা এটি। একটি মাত্র হোয়াটসঅ্যাপ বা ফেসবুক পেজ কানেক্ট করে আপনার পুরো সেলস ও সাপোর্ট টিম একসাথে কাজ করতে পারবে। আপনি নির্দিষ্ট চ্যাট নির্দিষ্ট এজেন্টের কাছে অ্যাসাইন করতে পারবেন, ইন্টারনাল নোট রাখতে পারবেন এবং এজেন্টের রেসপন্স টাইম ট্র্যাক করতে পারবেন।',
        },
        {
            q: 'ক্লাউড পিবিএক্স ও রিং গ্রুপ কীভাবে কাজ করে?',
            a: 'ইনকামিং কল আসার সাথে সাথে আমাদের আইভিআর (IVR) সিস্টেম স্বাগতম জানিয়ে কাস্টমারকে সঠিক ডিপার্টমেন্টে রিডাইরেক্ট করে এবং রিং গ্রুপের মাধ্যমে সব এজেন্টের এক্সটেনশনে একসাথে কল পৌঁছে দেয়। যে কোনো ফ্রি এজেন্ট কলটি পিক করতে পারেন এবং প্রয়োজনে অন্য ডিপার্টমেন্টের এক্সটেনশনে ট্রান্সফার করতে পারেন।',
        },
        {
            q: 'এআই চ্যাটবট ও অটো-রিপ্লাই কীভাবে কাস্টমার সার্ভিস দেয়?',
            a: 'কানেক্ট৩৬০-এ আধুনিক OpenAI GPT এবং Google Gemini ইন্টিগ্রেশন রয়েছে। আপনি আপনার ব্যবসার পণ্য, সেবা বা এফএকিউ দিয়ে এআই বটকে ট্রেইন করতে পারবেন। গ্রাহক মেসেজ দিলে এআই বট স্বয়ংক্রিয়ভাবে নির্ভুল তথ্য দেবে, অর্ডার ট্র্যাকিং লিংক পাঠাবে এবং প্রয়োজন হলে মানুষের এজেন্টের কাছে কনভারসেশন হ্যান্ডওভার করবে।',
        },
        {
            q: 'আমাদের ওয়েবসাইট বা সফটওয়্যারের সাথে কি এপিআই দিয়ে কানেক্ট করা যাবে?',
            a: 'অবশ্যই! আমাদের রয়েছে ডেভেলপার-ফ্রেন্ডলি এইচটিটিপি রেস্টফুল API ও রিয়েল-টাইম ওয়েবহুক। আপনার শপিফাই, উকমার্স কিংবা নিজস্ব ইআরপি/সিআরএম সিস্টেমের সাথে সংযুক্ত করে অর্ডার কনফার্মেশন, ওটিপি সেন্ডিং এবং ট্র্যাকিং নোটিফিকেশন স্বয়ংক্রিয়ভাবে পাঠাতে পারবেন।',
        },
    ];

    const testimonials = [
        {
            name: 'Khurshiduzzaman Ahamed',
            role: 'Managing Director, StyleCart BD',
            date: '15 Feb, 2026',
            service: 'Omnichannel CRM & WhatsApp',
            comment: 'কানেক্ট৩৬০ ব্যবহারের পর আমাদের ফেসবুক মেসেঞ্জার ও হোয়াটসঅ্যাপের মেসেজ মিস হওয়া শূন্যের কোঠায় নেমে এসেছে। সব চ্যাট ও অর্ডার এক জায়গায় পাওয়ায় আমাদের সেলস গত দুই মাসে প্রায় ৪০% বৃদ্ধি পেয়েছে।',
        },
        {
            name: 'Md. Tariqul Islam',
            role: 'Head of Customer Support, TechCare Solutions',
            date: '02 Mar, 2026',
            service: 'Cloud PBX & Messenger Calling',
            comment: 'ব্রাউজার থেকেই সরাসরি মেসেঞ্জার ও পিবিএক্স কল রিসিভ করার সিস্টেমটি অসাধারণ! আমাদের এজেন্টরা রিং গ্রুপের মাধ্যমে কল পায় এবং গ্রাহক কখনো ব্যস্ত পায় না। সুপার ফাস্ট ওয়েবআরটিসি অডিও কোয়ালিটি।',
        },
        {
            name: 'Syeda Nusrat Jahan',
            role: 'Founder & CEO, EduMentor Academy',
            date: '28 Mar, 2026',
            service: 'AI Chatbot & Automation',
            comment: 'আমাদের হাজার হাজার শিক্ষার্থীর কোর্স সম্পর্কিত সাধারণ প্রশ্নের উত্তর এখন কানেক্ট৩৬০ এর এআই বট দিন-রাত ২৪ ঘণ্টা স্বয়ংক্রিয়ভাবে দিচ্ছে। সাপোর্ট টিমের কাজের চাপ অর্ধেকের বেশি কমে গেছে।',
        },
    ];

    return (
        <LandingLayout>
            <SeoHead
                title="Connect360 - Omnichannel CRM, WebRTC Cloud PBX & AI Automation"
                description="আপনার সেলস ও কাস্টমার সার্ভিস টিমকে দিন সুপারপাওয়ার। হোয়াটসঅ্যাপ, ফেসবুক মেসেঞ্জার, ইনস্টাগ্রাম, ক্লাউড ভয়েস কলিং ও এআই বট এক ছাদের নিচে।"
            />

            {/* ── 1. Hero / Banner Section ── */}
            <section
                className="relative overflow-hidden pt-8 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-32 w-full"
                style={{
                    background: 'radial-gradient(circle at 75% 25%, rgba(72, 118, 255, 0.25) 0%, rgba(10, 14, 39, 0.96) 65%), #0a0e27',
                }}
            >
                {/* Background Grid Pattern */}
                <div
                    className="pointer-events-none absolute inset-0 opacity-15"
                    style={{
                        backgroundImage:
                            'linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)',
                        backgroundSize: '40px 40px',
                    }}
                />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                        {/* Left Column: Heading & CTAs */}
                        <div className="lg:col-span-7 text-center lg:text-left">
                            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#4876FF]/15 border border-[#4876FF]/30 text-xs font-semibold text-[#8eb0ff] mb-5 sm:mb-6 max-w-full">
                                <span className="w-2 h-2 rounded-full bg-[#4876FF] animate-pulse flex-shrink-0"></span>
                                <span className="truncate">Next-Gen Omnichannel CRM &amp; Cloud Telephony</span>
                            </div>

                            <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white leading-tight sm:leading-snug tracking-tight mb-4 sm:mb-5">
                                কানেক্ট৩৬০ ওমনিচ্যানেল সিআরএম <br className="hidden sm:inline" />
                                <span className="text-[#4876FF] block sm:inline mt-1 sm:mt-0">
                                    {text}
                                    <span className="animate-ping text-[#4876FF]">|</span>
                                </span>
                            </h1>

                            <p className="text-sm sm:text-base md:text-lg text-neutral-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed mb-6 sm:mb-8">
                                আপনার সেলস ও কাস্টমার সাপোর্ট টিমকে দিন সুপারপাওয়ার।
                                হোয়াটসঅ্যাপ, ফেসবুক মেসেঞ্জার, ইনস্টাগ্রাম, ক্লাউড ভয়েস কলিং ও স্মার্ট এআই বট এক ছাদের নিচে পরিচালনা করুন সহজে।
                            </p>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 sm:gap-4 max-w-md mx-auto lg:mx-0">
                                <Link
                                    href={route('register')}
                                    className="w-full sm:w-auto px-7 py-3.5 rounded-xl text-white font-bold text-center text-sm sm:text-base shadow-xl transition-all duration-200 hover:-translate-y-0.5 flex items-center justify-center gap-2"
                                    style={{
                                        background: 'linear-gradient(135deg, #4876FF, #2563eb)',
                                        boxShadow: '0 8px 24px rgba(72, 118, 255, 0.4)',
                                    }}
                                >
                                    <span>ফ্রি রেজিস্ট্রেশন করুন</span>
                                    <i className="fas fa-arrow-right text-xs"></i>
                                </Link>

                                <button
                                    type="button"
                                    onClick={() => setVideoModalOpen(true)}
                                    className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm sm:text-base transition flex items-center justify-center gap-2.5"
                                >
                                    <span className="w-6 h-6 rounded-full bg-[#4876FF] flex items-center justify-center text-white text-[10px] shadow">
                                        <i className="fas fa-play ml-0.5"></i>
                                    </span>
                                    <span>Watch Platform Tour</span>
                                </button>
                            </div>

                            {/* Trust Badges */}
                            <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-6 text-xs text-neutral-300">
                                <span className="flex items-center gap-1.5">
                                    <i className="fas fa-check-circle text-emerald-400"></i> No Credit Card Required
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <i className="fas fa-check-circle text-emerald-400"></i> Instant 1-Click Setup
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <i className="fas fa-check-circle text-emerald-400"></i> 24/7 Dedicated Support
                                </span>
                            </div>
                        </div>

                        {/* Right Column: Interactive Live Platform Showcase Mockup */}
                        <div className="lg:col-span-5 w-full">
                            <div className="relative mx-auto max-w-md lg:max-w-none">
                                <div className="absolute -inset-1.5 rounded-3xl bg-gradient-to-r from-[#4876FF] to-[#00d2ff] opacity-25 blur-xl"></div>

                                {/* Platform UI Simulation Window */}
                                <div className="relative rounded-2xl overflow-hidden border border-white/20 bg-[#0e1438] shadow-2xl p-4 sm:p-5 text-left text-white">
                                    {/* Mock Window Top Bar */}
                                    <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4 text-xs text-neutral-400">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block"></span>
                                            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
                                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                                            <span className="ml-2 font-mono text-[11px] text-neutral-300">Connect360 Live Inbox</span>
                                        </div>
                                        <span className="flex items-center gap-1 text-emerald-400">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                            Online (3 Agents)
                                        </span>
                                    </div>

                                    {/* Active Incoming Call Alert Simulation */}
                                    <div className="rounded-xl p-3 mb-3 bg-gradient-to-r from-emerald-600/20 to-blue-600/20 border border-emerald-500/40 flex items-center justify-between gap-3 animate-pulse">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white flex-shrink-0">
                                                <i className="fas fa-phone-alt text-xs"></i>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-white truncate">Facebook Messenger Call</p>
                                                <p className="text-[10px] text-emerald-300">SoftCents Systems Page • Ring Group 12000</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 flex-shrink-0">
                                            <span className="px-2.5 py-1 rounded bg-emerald-500 text-white text-[11px] font-bold">Answer</span>
                                        </div>
                                    </div>

                                    {/* Conversation Threads Simulation */}
                                    <div className="space-y-2 mb-3">
                                        <div className="rounded-xl p-2.5 bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs flex-shrink-0">
                                                    <i className="fab fa-whatsapp"></i>
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-semibold text-white truncate">Khurshiduzzaman (WhatsApp)</p>
                                                    <p className="text-[10px] text-neutral-400 truncate">প্রোডাক্টটির ডেলিভারি কবে পাবো?</p>
                                                </div>
                                            </div>
                                            <span className="text-[10px] text-[#4876FF] font-semibold bg-[#4876FF]/15 px-2 py-0.5 rounded-full flex-shrink-0">New Lead</span>
                                        </div>

                                        <div className="rounded-xl p-2.5 bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs flex-shrink-0">
                                                    <i className="fab fa-facebook-messenger"></i>
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-semibold text-white truncate">Nusrat Jahan (Messenger)</p>
                                                    <p className="text-[10px] text-neutral-400 truncate">এআই বট রিপ্লাই: আপনার অর্ডার কনফার্ম হয়েছে।</p>
                                                </div>
                                            </div>
                                            <span className="text-[10px] text-purple-400 font-semibold bg-purple-500/15 px-2 py-0.5 rounded-full flex-shrink-0">AI Bot</span>
                                        </div>
                                    </div>

                                    {/* Channel Stats Footer */}
                                    <div className="pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-center text-[10px] text-neutral-300">
                                        <div className="p-1.5 rounded bg-white/5">
                                            <p className="font-bold text-white text-xs">WhatsApp</p>
                                            <p className="text-emerald-400">Cloud API Active</p>
                                        </div>
                                        <div className="p-1.5 rounded bg-white/5">
                                            <p className="font-bold text-white text-xs">Messenger</p>
                                            <p className="text-blue-400">Page Voice Sync</p>
                                        </div>
                                        <div className="p-1.5 rounded bg-white/5">
                                            <p className="font-bold text-white text-xs">Cloud PBX</p>
                                            <p className="text-[#4876FF]">WebRTC Ext 601</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── 2. Trust Counters Section ── */}
            <section className="relative -mt-6 sm:-mt-8 z-20 w-full px-4 sm:px-6 lg:px-8">
                <div className="max-w-7xl mx-auto">
                    <div className="bg-[#101744] border border-white/15 rounded-2xl shadow-xl py-6 px-4 sm:px-8">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                            <div className="p-3 sm:p-4 rounded-xl bg-white/5 border border-white/10 text-center sm:text-left flex flex-col sm:flex-row items-center gap-3">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#4876FF]/15 border border-[#4876FF]/30 flex items-center justify-center text-[#4876FF] text-xl flex-shrink-0">
                                    <i className="fas fa-building"></i>
                                </div>
                                <div>
                                    <h4 className="text-xl sm:text-2xl font-extrabold text-white">1100+</h4>
                                    <p className="text-[11px] sm:text-xs text-neutral-400">Active Businesses</p>
                                </div>
                            </div>

                            <div className="p-3 sm:p-4 rounded-xl bg-white/5 border border-white/10 text-center sm:text-left flex flex-col sm:flex-row items-center gap-3">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 text-xl flex-shrink-0">
                                    <i className="fas fa-layer-group"></i>
                                </div>
                                <div>
                                    <h4 className="text-xl sm:text-2xl font-extrabold text-white">5-in-1</h4>
                                    <p className="text-[11px] sm:text-xs text-neutral-400">Omnichannel Inbox</p>
                                </div>
                            </div>

                            <div className="p-3 sm:p-4 rounded-xl bg-white/5 border border-white/10 text-center sm:text-left flex flex-col sm:flex-row items-center gap-3">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 text-xl flex-shrink-0">
                                    <i className="fas fa-phone-volume"></i>
                                </div>
                                <div>
                                    <h4 className="text-xl sm:text-2xl font-extrabold text-white">99.9%</h4>
                                    <p className="text-[11px] sm:text-xs text-neutral-400">PBX Call Uptime</p>
                                </div>
                            </div>

                            <div className="p-3 sm:p-4 rounded-xl bg-white/5 border border-white/10 text-center sm:text-left flex flex-col sm:flex-row items-center gap-3">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 text-xl flex-shrink-0">
                                    <i className="fas fa-robot"></i>
                                </div>
                                <div>
                                    <h4 className="text-xl sm:text-2xl font-extrabold text-white">24/7</h4>
                                    <p className="text-[11px] sm:text-xs text-neutral-400">AI Auto-Reply Bot</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── 3. Core Features Section ── */}
            <section id="features" className="py-16 sm:py-24 lg:py-28 relative w-full">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#4876FF] bg-[#4876FF]/10 px-3.5 py-1.5 rounded-full border border-[#4876FF]/20 inline-block mb-3">
                            Connect360 Power Suite
                        </span>
                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
                            প্রতিদিনের কাস্টমার যোগাযোগকে করুন দ্বিগুণ দ্রুত
                        </h2>
                        <p className="mt-3 text-neutral-400 text-sm sm:text-base">
                            হোয়াটসঅ্যাপ, মেসেঞ্জার এবং ক্লাউড ফোন কল হ্যান্ডেল করার জন্য আপনার পুরো টিমের সবচেয়ে নির্ভরযোগ্য অল-ইন-ওয়ান ওয়ার্কস্পেস।
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                        {/* Feature 1 */}
                        <div className="bg-[#10163a] border border-white/10 rounded-2xl p-6 sm:p-8 hover:border-[#4876FF]/50 transition-all duration-300 hover:-translate-y-1 shadow-lg group">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500/15 flex items-center justify-center mb-6 group-hover:bg-emerald-500 transition-colors">
                                <i className="fab fa-whatsapp text-emerald-400 group-hover:text-white text-2xl transition-colors"></i>
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2.5">অফিসিয়াল হোয়াটসঅ্যাপ ক্লাউড সিআরএম</h3>
                            <p className="text-sm text-neutral-400 leading-relaxed">
                                মেটা ক্লাউড এপিআই বা কিউআর কোড দিয়ে হোয়াটসঅ্যাপ নম্বর কানেক্ট করুন। টিমের একাধিক এজেন্ট একই নম্বর থেকে আনলিমিটেড কাস্টমারের সাথে চ্যাট ও সেলস সাপোর্ট দিতে পারবেন।
                            </p>
                        </div>

                        {/* Feature 2 */}
                        <div className="bg-[#10163a] border border-white/10 rounded-2xl p-6 sm:p-8 hover:border-[#4876FF]/50 transition-all duration-300 hover:-translate-y-1 shadow-lg group">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#4876FF]/15 flex items-center justify-center mb-6 group-hover:bg-[#4876FF] transition-colors">
                                <i className="fas fa-headset text-[#4876FF] group-hover:text-white text-2xl transition-colors"></i>
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2.5">মেসেঞ্জার ও পিবিএক্স ব্রাউজার কলিং</h3>
                            <p className="text-sm text-neutral-400 leading-relaxed">
                                ফেসবুক পেজে কাস্টমার কল দিলে ব্রাউজারেই সরাসরি বাজবে। ফ্রি-সুইচ ক্লাউড পিবিএক্স ও রিং গ্রুপের সাহায্যে সব এজেন্টের স্ক্রিনে একসাথে কল রিং হবে এবং যে কেউ রিসিভ করতে পারবেন।
                            </p>
                        </div>

                        {/* Feature 3 */}
                        <div className="bg-[#10163a] border border-white/10 rounded-2xl p-6 sm:p-8 hover:border-[#4876FF]/50 transition-all duration-300 hover:-translate-y-1 shadow-lg group">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-purple-500/15 flex items-center justify-center mb-6 group-hover:bg-purple-500 transition-colors">
                                <i className="fas fa-robot text-purple-400 group-hover:text-white text-2xl transition-colors"></i>
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2.5">স্মার্ট এআই চ্যাটবট ও অটো-রিপ্লাই</h3>
                            <p className="text-sm text-neutral-400 leading-relaxed">
                                ওপেনএআই জিপিটি এবং জেমিনি ইন্টিগ্রেশনের মাধ্যমে কাস্টমারদের প্রশ্নের তাৎক্ষণিক স্বয়ংক্রিয় উত্তর, প্রোডাক্ট ক্যাটালগ রিকমেন্ডেশন ও ২৪/৭ লিড সংগ্রহ নিশ্চিত করুন।
                            </p>
                        </div>

                        {/* Feature 4 */}
                        <div className="bg-[#10163a] border border-white/10 rounded-2xl p-6 sm:p-8 hover:border-[#4876FF]/50 transition-all duration-300 hover:-translate-y-1 shadow-lg group">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-blue-500/15 flex items-center justify-center mb-6 group-hover:bg-blue-500 transition-colors">
                                <i className="fab fa-facebook-messenger text-blue-400 group-hover:text-white text-2xl transition-colors"></i>
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2.5">মেসেঞ্জার ও ইনস্টাগ্রাম ইন্টিগ্রেশন</h3>
                            <p className="text-sm text-neutral-400 leading-relaxed">
                                ফেসবুক পেজ মেসেজ, পোস্টের কমেন্ট অটো-রিপ্লাই এবং ইনস্টাগ্রাম ডিএম একই ইনবক্সে হ্যান্ডেল করুন। সোশ্যাল কাস্টমারদের নাম ও প্রোফাইল ডাটা সিআরএমে অটো সেভ হবে।
                            </p>
                        </div>

                        {/* Feature 5 */}
                        <div className="bg-[#10163a] border border-white/10 rounded-2xl p-6 sm:p-8 hover:border-[#4876FF]/50 transition-all duration-300 hover:-translate-y-1 shadow-lg group">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-500/15 flex items-center justify-center mb-6 group-hover:bg-amber-500 transition-colors">
                                <i className="fas fa-bullhorn text-amber-400 group-hover:text-white text-2xl transition-colors"></i>
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2.5">মাল্টি-চ্যানেল ব্রডকাস্ট ক্যাম্পেইন</h3>
                            <p className="text-sm text-neutral-400 leading-relaxed">
                                মেটা অনুমোদিত অফিসিয়াল হোয়াটসঅ্যাপ টেমপ্লেট দিয়ে হাজার হাজার গ্রাহককে ১-ক্লিকে নোটিফিকেশন, ডিসকাউন্ট অফার ও জরুরি আপডেট ব্রডকাস্ট পাঠান।
                            </p>
                        </div>

                        {/* Feature 6 */}
                        <div className="bg-[#10163a] border border-white/10 rounded-2xl p-6 sm:p-8 hover:border-[#4876FF]/50 transition-all duration-300 hover:-translate-y-1 shadow-lg group">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-cyan-500/15 flex items-center justify-center mb-6 group-hover:bg-cyan-500 transition-colors">
                                <i className="fas fa-network-wired text-cyan-400 group-hover:text-white text-2xl transition-colors"></i>
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2.5">সেলস পাইপলাইন ও ই-কমার্স সিঙ্ক</h3>
                            <p className="text-sm text-neutral-400 leading-relaxed">
                                ভিজ্যুয়াল কানবান পাইপলাইনে প্রতিটি ডিলের স্ট্যাটাস ট্র্যাক করুন। শপিফাই ও উকমার্স ইন্টিগ্রেশনের মাধ্যমে কাস্টমারের অর্ডার হিস্ট্রি ইনবক্সেই দেখতে পারবেন।
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── 4. Deep-Dive Section: WebRTC Calling & Cloud PBX ── */}
            <section id="calling" className="py-16 sm:py-24 bg-[#070a1e] border-y border-white/10 w-full">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                        {/* Left: Call Feature Visual */}
                        <div className="lg:col-span-6 w-full">
                            <div className="bg-[#10163a] border border-white/15 rounded-2xl p-5 sm:p-7 shadow-2xl relative overflow-hidden">
                                <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-6">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-9 h-9 rounded-xl bg-[#4876FF]/20 flex items-center justify-center text-[#4876FF]">
                                            <i className="fas fa-phone-alt"></i>
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-white">Connect360 WebRTC Dialer</h4>
                                            <p className="text-[11px] text-neutral-400">FreeSWITCH 1.11 Cloud PBX</p>
                                        </div>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-semibold">
                                        SIP Registered
                                    </span>
                                </div>

                                <div className="space-y-3 mb-6">
                                    <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <span className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs">
                                                <i className="fab fa-facebook-messenger"></i>
                                            </span>
                                            <div>
                                                <p className="text-xs font-bold text-white">Messenger Inbound Call</p>
                                                <p className="text-[10px] text-neutral-400">Auto Ring Group (Ext 601, 501, 103)</p>
                                            </div>
                                        </div>
                                        <span className="text-xs font-mono font-bold text-emerald-400">Ringing...</span>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs">
                                                <i className="fas fa-phone"></i>
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-white">DID SIP Extension 103</p>
                                                <p className="text-[10px] text-neutral-400">WebRTC Opus Codec HD Audio</p>
                                            </div>
                                        </div>
                                        <span className="text-xs font-mono font-bold text-blue-400">Active Leg</span>
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl bg-gradient-to-r from-[#4876FF]/20 to-purple-600/20 border border-[#4876FF]/40 text-xs text-neutral-300">
                                    <p className="font-semibold text-white mb-1">
                                        <i className="fas fa-check-circle text-emerald-400 me-1.5"></i>
                                        জিরো হার্ডওয়্যার খরচ
                                    </p>
                                    <p className="leading-relaxed text-[11px] text-neutral-300">
                                        কোনো ফিজিক্যাল আইপি ফোন বা এক্সটার্নাল হার্ডওয়্যার কেনার প্রয়োজন নেই। আপনার টিম সরাসরি ল্যাপটপ বা কম্পিউটার ব্রাউজার থেকেই সব কল রিসিভ ও ট্রান্সফার করতে পারে।
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Right: Feature Descriptions */}
                        <div className="lg:col-span-6">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#4876FF] bg-[#4876FF]/10 px-3.5 py-1.5 rounded-full border border-[#4876FF]/20 inline-block mb-3">
                                Advanced Cloud Telephony
                            </span>
                            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight mb-4">
                                সরাসরি ব্রাউজারে ভয়েস কলিং ও ক্লাউড পিবিএক্স
                            </h2>
                            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed mb-6">
                                কানেক্ট৩৬০-এর মাধ্যমে গ্রাহকদের সোশ্যাল কল ও প্রফেশনাল পিবিএক্স কল একই সিস্টেমে একীভূত করা হয়েছে। কাস্টমার ফেসবুক মেসেঞ্জারে কল দিক কিংবা আপনার অফিসিয়াল ডিআইডি ফোন নম্বরে—সব কল সরাসরি আপনার সিআরএম ডায়ালারে রিং হবে।
                            </p>

                            <div className="space-y-3 mb-8 text-sm text-neutral-300">
                                <div className="flex items-start gap-3">
                                    <i className="fas fa-check-circle text-emerald-400 mt-1 flex-shrink-0"></i>
                                    <span><strong>মেসেঞ্জার ১-ক্লিক কলিং:</strong> ইনবক্সের যেকোনো কাস্টমারকে সরাসরি ফেসবুক মেসেঞ্জারে অডিও কল করুন কোনো ফোন নম্বর ছাড়াই।</span>
                                </div>
                                <div className="flex items-start gap-3">
                                    <i className="fas fa-check-circle text-emerald-400 mt-1 flex-shrink-0"></i>
                                    <span><strong>রিং গ্রুপ ও আইভিআর:</strong> ইনকামিং কল আসলে একাধিক এজেন্টের স্ক্রিনে একসাথে রিং হয়, ফলে কোনো গ্রাহককে অপেক্ষায় থাকতে হয় না।</span>
                                </div>
                                <div className="flex items-start gap-3">
                                    <i className="fas fa-check-circle text-emerald-400 mt-1 flex-shrink-0"></i>
                                    <span><strong>ইন্টার-এক্সটেনশন ফ্রি কলিং:</strong> এজেন্টরা একে অপরের সাথে সম্পূর্ণ ফ্রিতে কথা বলতে এবং প্রয়োজনমতো কাস্টমার কল এক এক্সটেনশন থেকে অন্য এক্সটেনশনে ট্রান্সফার করতে পারেন।</span>
                                </div>
                            </div>

                            <Link
                                href={route('register')}
                                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-white font-bold text-sm transition hover:opacity-90 shadow-lg"
                                style={{ background: 'linear-gradient(135deg, #4876FF, #2563eb)' }}
                            >
                                <span>Try Cloud Calling Free</span>
                                <i className="fas fa-arrow-right text-xs"></i>
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── 5. AI Bot & Omnichannel Automation Section ── */}
            <section id="ai-bot" className="py-16 sm:py-24 relative w-full">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                        {/* Left: Text */}
                        <div className="lg:col-span-6 order-2 lg:order-1">
                            <span className="text-xs font-bold uppercase tracking-wider text-purple-400 bg-purple-500/10 px-3.5 py-1.5 rounded-full border border-purple-500/20 inline-block mb-3">
                                AI-Powered Assistant
                            </span>
                            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight mb-4">
                                ২৪/৭ স্মার্ট এআই কাস্টমার সাপোর্ট ও অটো-সেলস
                            </h2>
                            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed mb-6">
                                আপনার টিম যখন ঘুমাচ্ছে বা ব্যস্ত রয়েছে, কানেক্ট৩৬০ এআই অ্যাসিস্ট্যান্ট তখনও আপনার ব্যবসার জন্য কাস্টমার ডিল ক্লোজ করছে। সাধারণ প্রশ্নোত্তর থেকে শুরু করে প্রোডাক্ট রেকমেন্ডেশন—সবকিছু স্বয়ংক্রিয়ভাবে সম্পন্ন হবে।
                            </p>

                            <div className="space-y-3 mb-8 text-sm text-neutral-300">
                                <div className="flex items-start gap-3">
                                    <i className="fas fa-check-circle text-purple-400 mt-1 flex-shrink-0"></i>
                                    <span><strong>কাস্টম নলেজ বেস ট্রেনিং:</strong> আপনার ওয়েবসাইটের লিংক বা পিডিএফ আপলোড করে এআইকে আপনার নিজস্ব প্রোডাক্ট ও পলিসির উপর ট্রেইন করুন।</span>
                                </div>
                                <div className="flex items-start gap-3">
                                    <i className="fas fa-check-circle text-purple-400 mt-1 flex-shrink-0"></i>
                                    <span><strong>হিউম্যান হ্যান্ডওভার:</strong> জটিল প্রশ্নের ক্ষেত্রে এআই নিজে উত্তর না দিয়ে সঙ্গে সঙ্গে কাস্টমারকে সংশ্লিষ্ট এজেন্টের কাছে ট্রান্সফার করে দেয়।</span>
                                </div>
                                <div className="flex items-start gap-3">
                                    <i className="fas fa-check-circle text-purple-400 mt-1 flex-shrink-0"></i>
                                    <span><strong>স্মার্ট ড্রাফট সাজেশন:</strong> এজেন্টের চ্যাট স্ক্রিনে এআই দ্রুত রিপ্লাই ড্রাফট করে রাখে, এজেন্ট ১-ক্লিকে তা অ্যাপ্রুভ বা সেন্ড করতে পারেন।</span>
                                </div>
                            </div>

                            <Link
                                href={route('register')}
                                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-white font-bold text-sm transition hover:opacity-90 shadow-lg"
                                style={{ background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)' }}
                            >
                                <span>Get Started with AI Bot</span>
                                <i className="fas fa-arrow-right text-xs"></i>
                            </Link>
                        </div>

                        {/* Right: AI Flow Graphic */}
                        <div className="lg:col-span-6 order-1 lg:order-2 w-full">
                            <div className="bg-[#10163a] border border-white/15 rounded-2xl p-5 sm:p-7 shadow-2xl relative">
                                <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-5">
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-400">
                                            <i className="fas fa-brain"></i>
                                        </div>
                                        <h4 className="text-sm font-bold text-white">AI Flow Automation</h4>
                                    </div>
                                    <span className="text-[11px] font-mono text-purple-300">OpenAI &amp; Gemini Powered</span>
                                </div>

                                <div className="space-y-3">
                                    <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                        <div className="flex items-center justify-between text-xs text-neutral-400 mb-1">
                                            <span>Customer Trigger:</span>
                                            <span>Just now</span>
                                        </div>
                                        <p className="text-xs font-semibold text-white">&ldquo;আমার পার্সেলটি কি শিপমেন্ট করা হয়েছে?&rdquo;</p>
                                    </div>

                                    <div className="flex justify-center text-neutral-500 my-1">
                                        <i className="fas fa-arrow-down text-xs"></i>
                                    </div>

                                    <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30">
                                        <div className="flex items-center justify-between text-xs text-purple-400 mb-1">
                                            <span>Connect360 AI Reasoning:</span>
                                            <span className="font-mono text-[10px]">98ms execution</span>
                                        </div>
                                        <p className="text-xs text-neutral-200">Shopify API থেকে অর্ডার নম্বর #3491 ভেরিফাই করা হয়েছে।</p>
                                    </div>

                                    <div className="flex justify-center text-neutral-500 my-1">
                                        <i className="fas fa-arrow-down text-xs"></i>
                                    </div>

                                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                                        <div className="flex items-center justify-between text-xs text-emerald-400 mb-1">
                                            <span>Auto-Sent to WhatsApp:</span>
                                            <span className="text-[10px]">Delivered</span>
                                        </div>
                                        <p className="text-xs text-neutral-200">
                                            &ldquo;হ্যাঁ, আপনার পার্সেলটি অলরেডি কুরিয়ারে দেওয়া হয়েছে। ট্র্যাকিং আইডি: REDX-98214। আগামীকালের মধ্যে ডেলিভারি পাবেন।&rdquo;
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── 6. Pricing Plans Section (100% Connect360 Plans) ── */}
            <section id="pricing" className="py-16 sm:py-24 lg:py-28 bg-[#070a1e] border-t border-white/10 w-full">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#4876FF] bg-[#4876FF]/10 px-3.5 py-1.5 rounded-full border border-[#4876FF]/20 inline-block mb-3">
                            Simple &amp; Transparent Pricing
                        </span>
                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
                            আপনার ব্যবসার উপযুক্ত কানেক্ট৩৬০ প্ল্যান বেছে নিন
                        </h2>
                        <p className="mt-3 text-neutral-400 text-sm sm:text-base">
                            কোনো লুকায়িত খরচ নেই। মাসিক অথবা বাৎসরিক বিলিংয়ে অতিরিক্ত ২০% ছাড় উপভোগ করুন।
                        </p>

                        {/* Monthly / Yearly Toggle */}
                        <div className="mt-6 sm:mt-8 inline-flex items-center gap-1 rounded-xl bg-white/5 border border-white/15 p-1">
                            <button
                                type="button"
                                onClick={() => setIsYearly(false)}
                                className={`px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                                    !isYearly
                                        ? 'bg-[#4876FF] text-white shadow-md'
                                        : 'text-neutral-400 hover:text-white'
                                }`}
                            >
                                Monthly Billing
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsYearly(true)}
                                className={`px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                                    isYearly
                                        ? 'bg-[#4876FF] text-white shadow-md'
                                        : 'text-neutral-400 hover:text-white'
                                }`}
                            >
                                <span>Yearly Billing</span>
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                    SAVE 20%
                                </span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 items-stretch">
                        {displayPlans.map((plan) => (
                            <div
                                key={plan.id}
                                className={`rounded-2xl overflow-hidden flex flex-col transition-all duration-300 ${
                                    plan.is_featured
                                        ? 'bg-white text-neutral-900 shadow-2xl ring-2 ring-[#4876FF] lg:-translate-y-2 relative'
                                        : 'bg-white text-neutral-900 shadow-lg hover:-translate-y-1'
                                }`}
                            >
                                {/* Featured Ribbon */}
                                {plan.is_featured && (
                                    <div
                                        className="text-white text-xs font-bold px-4 py-1.5 uppercase text-center tracking-wider"
                                        style={{ background: 'linear-gradient(135deg, #4876FF, #00d2ff)' }}
                                    >
                                        <i className="fas fa-fire me-1"></i> Most Popular
                                    </div>
                                )}

                                {/* Plan Header */}
                                <div className="p-6 text-center border-b border-neutral-100 bg-neutral-50/70">
                                    <h3 className="text-xl font-bold text-neutral-900 mb-1">{plan.name}</h3>
                                    <p className="text-xs text-neutral-500">{plan.badge}</p>
                                    <div className="my-3">
                                        <span className="text-3xl sm:text-4xl font-extrabold text-[#4876FF]">
                                            {plan.price_label}
                                        </span>
                                        <span className="text-neutral-500 text-xs block mt-1">
                                            {plan.price_label === 'Free' ? 'Forever Free' : (isYearly ? '/ billed annually' : '/ billed monthly')}
                                        </span>
                                    </div>
                                </div>

                                {/* Plan Body */}
                                <div className="p-6 flex-1 flex flex-col">
                                    {/* Limits Highlight Box */}
                                    <div className="bg-[#f8faff] rounded-xl p-3.5 mb-5 border border-dashed border-[#4876FF]/40 text-xs">
                                        <div className="flex justify-between py-1 border-b border-neutral-200">
                                            <span className="text-neutral-600 font-semibold">Team Members:</span>
                                            <span className="font-bold text-neutral-900">{plan.limits?.agents || 'Multi-Agent'}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-neutral-200">
                                            <span className="text-neutral-600 font-semibold">Channels:</span>
                                            <span className="font-bold text-neutral-900">{plan.limits?.channels || 'WhatsApp + Messenger'}</span>
                                        </div>
                                        <div className="flex justify-between pt-1">
                                            <span className="text-neutral-600 font-semibold">Voice &amp; PBX:</span>
                                            <span className="font-bold text-neutral-900">{plan.limits?.voice || 'WebRTC PBX'}</span>
                                        </div>
                                    </div>

                                    {/* Features Checklist */}
                                    <ul className="space-y-2.5 text-xs sm:text-sm text-neutral-700 flex-1 mb-6">
                                        {plan.features.map((feat, idx) => (
                                            <li key={idx} className="flex items-start gap-2.5">
                                                <i className="fas fa-check-circle text-emerald-500 mt-0.5 flex-shrink-0"></i>
                                                <span>{feat}</span>
                                            </li>
                                        ))}
                                    </ul>

                                    {/* Buy Button */}
                                    <Link
                                        href={route('register')}
                                        className={`w-full py-3 rounded-full text-center text-sm font-bold uppercase tracking-wider transition-all duration-200 block ${
                                            plan.is_featured
                                                ? 'text-white shadow-lg shadow-[#4876FF]/30 hover:opacity-95'
                                                : 'border-2 border-[#4876FF] text-[#4876FF] hover:bg-[#4876FF] hover:text-white'
                                        }`}
                                        style={
                                            plan.is_featured
                                                ? { background: 'linear-gradient(135deg, #4876FF, #2563eb)' }
                                                : {}
                                        }
                                    >
                                        <i className="fas fa-shopping-cart me-1.5"></i> শুরু করুন
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── 7. FAQs Section (100% Connect360 FAQs) ── */}
            <section id="faqs" className="py-16 sm:py-24 relative w-full">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#4876FF] bg-[#4876FF]/10 px-3.5 py-1.5 rounded-full border border-[#4876FF]/20 inline-block mb-3">
                            Questions &amp; Answers
                        </span>
                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
                            প্রায়শই জিজ্ঞাসিত প্রশ্নাবলী (FAQ)
                        </h2>
                        <p className="mt-3 text-neutral-400 text-sm sm:text-base">
                            কানেক্ট৩৬০ ওমনিচ্যানেল সিআরএম ও ক্লাউড কলিং সম্পর্কে সচরাচর জানতে চাওয়া প্রশ্নগুলোর সহজ উত্তর।
                        </p>
                    </div>

                    <div className="max-w-4xl mx-auto space-y-3.5">
                        {faqs.map((faq, idx) => (
                            <div
                                key={idx}
                                className="bg-[#10163a] border border-white/10 rounded-xl overflow-hidden transition"
                            >
                                <button
                                    type="button"
                                    onClick={() => setFaqOpen(faqOpen === idx ? -1 : idx)}
                                    className="w-full px-5 sm:px-6 py-4 text-left font-semibold text-white flex items-center justify-between gap-4 text-sm sm:text-base hover:text-[#4876FF] transition"
                                >
                                    <span>{faq.q}</span>
                                    <i
                                        className={`fas fa-chevron-down text-xs text-[#4876FF] transform transition-transform duration-200 flex-shrink-0 ${
                                            faqOpen === idx ? 'rotate-180' : ''
                                        }`}
                                    ></i>
                                </button>
                                {faqOpen === idx && (
                                    <div className="px-5 sm:px-6 pb-4 pt-1 text-sm text-neutral-300 leading-relaxed border-t border-white/5">
                                        {faq.a}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── 8. Customer Testimonials Section ── */}
            <section className="py-16 sm:py-24 bg-[#070a1e] border-t border-white/10 w-full">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-3.5 py-1.5 rounded-full border border-amber-500/20 inline-block mb-3">
                            Customer Success
                        </span>
                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
                            গ্রাহকদের বাস্তব অভিজ্ঞতা ও মতামত
                        </h2>
                        <p className="mt-3 text-neutral-400 text-sm sm:text-base">
                            কানেক্ট৩৬০ ব্যবহার করে ব্যবসা পরিচালনা করছেন এমন শীর্ষস্থানীয় কোম্পানি ও উদ্যোক্তাদের সন্তুষ্টির রিভিউ।
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                        {testimonials.map((t, idx) => (
                            <div
                                key={idx}
                                className="bg-[#10163a] border border-white/10 rounded-2xl p-6 flex flex-col justify-between shadow-lg"
                            >
                                <div>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex text-amber-400 text-xs sm:text-sm gap-1">
                                            <i className="fas fa-star"></i>
                                            <i className="fas fa-star"></i>
                                            <i className="fas fa-star"></i>
                                            <i className="fas fa-star"></i>
                                            <i className="fas fa-star"></i>
                                        </div>
                                        <span className="text-[11px] text-neutral-400">{t.service}</span>
                                    </div>
                                    <p className="text-sm text-neutral-300 leading-relaxed italic mb-6">
                                        &ldquo;{t.comment}&rdquo;
                                    </p>
                                </div>

                                <div className="flex items-center gap-3 pt-4 border-t border-white/10">
                                    <div className="w-10 h-10 rounded-full bg-[#4876FF] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                        {t.name.charAt(0)}
                                    </div>
                                    <div className="min-w-0">
                                        <h4 className="text-sm font-bold text-white truncate">{t.name}</h4>
                                        <p className="text-xs text-neutral-400 truncate">{t.role}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── 9. High-Converting CTA Banner ── */}
            <section className="py-12 sm:py-16 bg-[#0a0e27] w-full px-4 sm:px-6 lg:px-8">
                <div className="max-w-7xl mx-auto">
                    <div
                        className="rounded-3xl p-6 sm:p-12 lg:p-16 text-center relative overflow-hidden shadow-2xl border border-white/15"
                        style={{
                            background: 'linear-gradient(135deg, #10163a 0%, #1e285e 50%, #0d1233 100%)',
                        }}
                    >
                        <h2 className="text-xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight mb-4">
                            আজই আপনার ব্যবসার সেলস ও সাপোর্ট টিমকে আধুনিক করুন
                        </h2>
                        <p className="text-xs sm:text-sm md:text-base text-neutral-300 max-w-2xl mx-auto leading-relaxed mb-6 sm:mb-8">
                            শত শত সফল ব্যবসার মতো আপনিও কানেক্ট৩৬০ ওমনিচ্যানেল প্ল্যাটফর্মের সাহায্যে কাস্টমার সাপোর্ট ও সেলস দ্বিগুণ দ্রুত করুন। কোনো টেকনিক্যাল জটিলতা নেই।
                        </p>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-md mx-auto">
                            <Link
                                href={route('register')}
                                className="w-full sm:w-auto px-8 py-3.5 rounded-xl text-white font-bold text-sm sm:text-base shadow-xl transition-all duration-200 hover:-translate-y-0.5 text-center"
                                style={{
                                    background: 'linear-gradient(135deg, #4876FF, #2563eb)',
                                    boxShadow: '0 8px 24px rgba(72, 118, 255, 0.4)',
                                }}
                            >
                                <i className="fas fa-user-plus me-2"></i> ফ্রি রেজিস্ট্রেশন করুন
                            </Link>
                            <Link
                                href="/contact"
                                className="w-full sm:w-auto px-7 py-3.5 rounded-xl border border-white/30 text-white font-semibold text-sm sm:text-base hover:bg-white/10 transition text-center"
                            >
                                <i className="fas fa-headset me-2"></i> কাস্টমার কেয়ারে কথা বলুন
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Video Modal ── */}
            {videoModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                    <div className="relative w-full max-w-3xl bg-[#0a0e27] border border-white/20 rounded-2xl overflow-hidden shadow-2xl">
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
                            <h3 className="text-sm font-bold text-white">Connect360 Platform Walkthrough</h3>
                            <button
                                type="button"
                                onClick={() => setVideoModalOpen(false)}
                                className="text-neutral-400 hover:text-white text-base w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/10 transition"
                            >
                                <i className="fas fa-times"></i>
                            </button>
                        </div>
                        <div className="aspect-video w-full bg-black">
                            <iframe
                                className="w-full h-full"
                                src="https://www.youtube.com/embed/dQw4w9WgXcQ"
                                title="Platform Video"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                            ></iframe>
                        </div>
                    </div>
                </div>
            )}
        </LandingLayout>
    );
}
