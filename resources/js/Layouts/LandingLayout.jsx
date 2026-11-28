import { useState, useEffect } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/hooks/useLocale';
import { useBranding } from '@/hooks/useBranding';

export default function LandingLayout({ children }) {
    const { t } = useTranslation();
    const page = usePage();
    const auth = page.props.auth;
    const { locale: currentLocale, setLocale } = useLocale();
    const { appName, logoUrl } = useBranding();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [langDropdown, setLangDropdown] = useState(false);

    // Prevent body scroll when mobile menu is open
    useEffect(() => {
        if (mobileOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [mobileOpen]);

    const NAV_LINKS = [
        { label: 'Home', href: '/' },
        { label: 'Features', href: '/#features' },
        { label: 'Omnichannel', href: '/#omnichannel' },
        { label: 'Cloud PBX & Calling', href: '/#calling' },
        { label: 'AI Bot', href: '/#ai-bot' },
        { label: 'Pricing', href: '/pricing' },
        { label: 'FAQs', href: '/faq' },
        { label: 'Contact', href: '/contact' },
    ];

    const brandLogo = (className = 'h-8 sm:h-9 md:h-10 w-auto max-w-[130px] sm:max-w-[160px] md:max-w-[190px] object-contain') => (
        <img
            src={logoUrl || '/images/softcents/logo.svg'}
            alt={appName || 'Connect360'}
            className={className}
            onError={(e) => {
                e.target.onerror = null;
                e.target.src = '/images/softcents/logo.svg';
            }}
        />
    );

    return (
        <div className="min-h-screen bg-[#0a0e27] text-white flex flex-col font-sans selection:bg-[#4876FF] selection:text-white overflow-x-hidden w-full">
            {/* ── Top Bar ── */}
            <div className="bg-[#070a1e] border-b border-white/10 text-xs text-neutral-300 py-2 hidden md:block">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
                    <div className="flex items-center gap-6">
                        <a
                            href="tel:09617510222"
                            className="flex items-center gap-2 hover:text-white transition-colors"
                        >
                            <i className="fas fa-phone-alt text-[#4876FF] text-xs"></i>
                            <span>09617510222 (10AM - 5PM)</span>
                        </a>
                        <a
                            href="mailto:support@softcents.com"
                            className="flex items-center gap-2 hover:text-white transition-colors"
                        >
                            <i className="fas fa-envelope text-[#4876FF] text-xs"></i>
                            <span>support@softcents.com</span>
                        </a>
                    </div>

                    <div className="flex items-center gap-4">
                        {/* Language Selector */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setLangDropdown(!langDropdown)}
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-xs transition"
                            >
                                <i className="fas fa-globe text-neutral-400"></i>
                                <span>{currentLocale === 'bn' ? 'বাংলা' : 'English'}</span>
                                <i className="fas fa-chevron-down text-[10px] text-neutral-400"></i>
                            </button>
                            {langDropdown && (
                                <div className="absolute right-0 mt-1.5 w-32 bg-[#10163a] border border-white/10 rounded-lg shadow-xl py-1 z-50">
                                    <button
                                        type="button"
                                        onClick={() => { setLocale('en'); setLangDropdown(false); }}
                                        className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[#4876FF]/20 flex items-center gap-2 ${currentLocale === 'en' ? 'text-[#4876FF] font-semibold' : 'text-neutral-300'}`}
                                    >
                                        English
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setLocale('bn'); setLangDropdown(false); }}
                                        className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[#4876FF]/20 flex items-center gap-2 ${currentLocale === 'bn' ? 'text-[#4876FF] font-semibold' : 'text-neutral-300'}`}
                                    >
                                        বাংলা (Bengali)
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Social Icons */}
                        <div className="flex items-center gap-2 border-l border-white/15 pl-4">
                            <a
                                href="https://www.facebook.com/"
                                target="_blank"
                                rel="noreferrer"
                                aria-label="Facebook"
                                className="w-6 h-6 rounded flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <i className="fab fa-facebook-f text-xs"></i>
                            </a>
                            <a
                                href="https://twitter.com/"
                                target="_blank"
                                rel="noreferrer"
                                aria-label="Twitter"
                                className="w-6 h-6 rounded flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <i className="fab fa-twitter text-xs"></i>
                            </a>
                            <a
                                href="https://linkedin.com/"
                                target="_blank"
                                rel="noreferrer"
                                aria-label="LinkedIn"
                                className="w-6 h-6 rounded flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <i className="fab fa-linkedin-in text-xs"></i>
                            </a>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Main Sticky Header ── */}
            <header className="sticky top-0 z-40 bg-[#0a0e27]/95 backdrop-blur-md border-b border-white/10 transition-all">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
                    {/* Logo */}
                    <Link href="/" className="flex items-center flex-shrink-0 group">
                        {brandLogo()}
                    </Link>

                    {/* Desktop Navigation Links */}
                    <nav className="hidden lg:flex items-center gap-1 xl:gap-2">
                        {NAV_LINKS.map((link) => (
                            <Link
                                key={link.label}
                                href={link.href}
                                className="px-3 py-2 text-sm font-medium text-neutral-200 hover:text-white hover:bg-white/5 rounded-md transition duration-150 whitespace-nowrap"
                            >
                                {link.label}
                            </Link>
                        ))}
                    </nav>

                    {/* Header Action Buttons */}
                    <div className="flex items-center gap-2 sm:gap-3">
                        {auth?.user ? (
                            <>
                                <Link
                                    href={route('client.dashboard')}
                                    className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-md border border-white/30 text-white hover:bg-white/10 transition"
                                >
                                    <i className="fas fa-th-large text-xs"></i>
                                    <span className="hidden sm:inline">Dashboard</span>
                                </Link>
                                <Link
                                    href={route('logout')}
                                    method="post"
                                    as="button"
                                    className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-md bg-red-600 hover:bg-red-700 text-white transition"
                                >
                                    <i className="fas fa-sign-out-alt text-xs"></i>
                                    <span className="hidden sm:inline">Sign Out</span>
                                </Link>
                            </>
                        ) : (
                            <>
                                <Link
                                    href={route('login')}
                                    className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-md border border-white/40 text-white hover:bg-white hover:text-[#0a0e27] transition-all duration-200"
                                >
                                    <i className="fas fa-sign-in-alt text-xs"></i>
                                    <span>Login</span>
                                </Link>
                                <Link
                                    href={route('register')}
                                    className="hidden sm:inline-flex items-center gap-1.5 px-4 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-md text-white shadow-lg transition-all duration-200 hover:shadow-[#4876FF]/40 hover:-translate-y-0.5"
                                    style={{
                                        background: 'linear-gradient(135deg, #4876FF, #2563eb)',
                                    }}
                                >
                                    <i className="fas fa-user-plus text-xs"></i>
                                    <span>Register</span>
                                </Link>
                            </>
                        )}

                        {/* Mobile Hamburger Button */}
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            aria-label="Open mobile menu"
                            className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-white/20 bg-white/5 flex items-center justify-center text-white hover:bg-white/10 transition flex-shrink-0"
                        >
                            <i className="fas fa-bars text-base"></i>
                        </button>
                    </div>
                </div>
            </header>

            {/* ── Mobile Drawer Overlay ── */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
                        onClick={() => setMobileOpen(false)}
                    />

                    {/* Drawer Content */}
                    <div className="relative ml-auto w-full max-w-xs sm:max-w-sm bg-[#0d1233] h-full shadow-2xl p-6 flex flex-col justify-between overflow-y-auto z-10 border-l border-white/15">
                        <div>
                            {/* Drawer Header */}
                            <div className="flex items-center justify-between pb-5 border-b border-white/10 mb-6">
                                <Link href="/" onClick={() => setMobileOpen(false)}>
                                    {brandLogo('h-8 w-auto max-w-[140px] object-contain')}
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setMobileOpen(false)}
                                    aria-label="Close menu"
                                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition"
                                >
                                    <i className="fas fa-times"></i>
                                </button>
                            </div>

                            {/* Drawer Links */}
                            <nav className="space-y-1">
                                {NAV_LINKS.map((link) => (
                                    <Link
                                        key={link.label}
                                        href={link.href}
                                        onClick={() => setMobileOpen(false)}
                                        className="block px-3 py-2.5 text-base font-medium text-neutral-200 hover:text-white hover:bg-white/5 rounded-lg transition"
                                    >
                                        {link.label}
                                    </Link>
                                ))}
                            </nav>
                        </div>

                        {/* Drawer Bottom Actions */}
                        <div className="pt-6 border-t border-white/10 mt-6 space-y-3">
                            {auth?.user ? (
                                <>
                                    <Link
                                        href={route('client.dashboard')}
                                        onClick={() => setMobileOpen(false)}
                                        className="w-full text-center py-2.5 rounded-lg border border-white/20 text-sm font-semibold text-white hover:bg-white/10 transition block"
                                    >
                                        Dashboard
                                    </Link>
                                    <Link
                                        href={route('logout')}
                                        method="post"
                                        as="button"
                                        className="w-full text-center py-2.5 rounded-lg bg-red-600 text-sm font-semibold text-white hover:bg-red-700 transition block"
                                    >
                                        Sign Out
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link
                                        href={route('register')}
                                        onClick={() => setMobileOpen(false)}
                                        className="w-full text-center py-3 rounded-lg text-sm font-semibold text-white transition block shadow-lg"
                                        style={{ background: 'linear-gradient(135deg, #4876FF, #2563eb)' }}
                                    >
                                        <i className="fas fa-user-plus me-1.5"></i> Register / শুরু করুন
                                    </Link>
                                    <Link
                                        href={route('login')}
                                        onClick={() => setMobileOpen(false)}
                                        className="w-full text-center py-2.5 rounded-lg border border-[#4876FF] text-[#4876FF] hover:bg-[#4876FF] hover:text-white text-sm font-semibold transition block"
                                    >
                                        <i className="fas fa-sign-in-alt me-1.5"></i> Login
                                    </Link>
                                </>
                            )}

                            {/* Contact Support in Drawer */}
                            <div className="pt-4 text-xs text-neutral-400 space-y-1.5">
                                <p className="flex items-center gap-2">
                                    <i className="fas fa-phone-alt text-[#4876FF]"></i>
                                    <span>09617510222 (10AM - 5PM)</span>
                                </p>
                                <p className="flex items-center gap-2">
                                    <i className="fas fa-envelope text-[#4876FF]"></i>
                                    <span>support@softcents.com</span>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Page Content ── */}
            <main className="flex-1 w-full overflow-x-hidden">{children}</main>

            {/* ── Footer ── */}
            <footer
                className="relative bg-[#070a1e] border-t border-white/10 text-neutral-300 pt-12 sm:pt-16 pb-8 overflow-hidden w-full"
                style={{
                    backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(72, 118, 255, 0.08) 0%, transparent 60%)',
                }}
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    {/* Top Row: Brand & Quick Links */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10 pb-10 border-b border-white/10">
                        {/* Col 1: About Connect360 */}
                        <div>
                            <Link href="/" className="inline-block mb-4">
                                {brandLogo('h-9 w-auto max-w-[160px] object-contain')}
                            </Link>
                            <p className="text-sm text-neutral-400 leading-relaxed mb-5">
                                Connect360 by SoftCents Systems is a next-generation Omnichannel CRM, WebRTC Cloud PBX, and AI automation platform helping businesses streamline sales and 24/7 customer support.
                            </p>
                            <div className="flex items-center gap-2.5">
                                <a
                                    href="https://www.facebook.com/"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="w-8 h-8 rounded-full bg-white/5 hover:bg-[#4876FF] hover:text-white flex items-center justify-center text-neutral-400 transition"
                                    aria-label="Facebook"
                                >
                                    <i className="fab fa-facebook-f text-xs"></i>
                                </a>
                                <a
                                    href="https://twitter.com/"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="w-8 h-8 rounded-full bg-white/5 hover:bg-[#4876FF] hover:text-white flex items-center justify-center text-neutral-400 transition"
                                    aria-label="Twitter"
                                >
                                    <i className="fab fa-twitter text-xs"></i>
                                </a>
                                <a
                                    href="https://linkedin.com/"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="w-8 h-8 rounded-full bg-white/5 hover:bg-[#4876FF] hover:text-white flex items-center justify-center text-neutral-400 transition"
                                    aria-label="LinkedIn"
                                >
                                    <i className="fab fa-linkedin-in text-xs"></i>
                                </a>
                            </div>
                        </div>

                        {/* Col 2: Core Platform Modules */}
                        <div>
                            <h4 className="text-base font-bold text-white mb-4 pb-2 border-b border-white/10 inline-block">
                                Platform Modules
                            </h4>
                            <ul className="space-y-2.5 text-sm">
                                <li>
                                    <Link href="/#omnichannel" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        Omnichannel Unified Inbox
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/#calling" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        WebRTC Cloud PBX &amp; Calling
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/#calling" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        Messenger &amp; WhatsApp Audio Calls
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/#ai-bot" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        AI Chatbot &amp; Auto-Reply
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/#features" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        Multi-Channel Broadcast Campaigns
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        {/* Col 3: Company & Support */}
                        <div>
                            <h4 className="text-base font-bold text-white mb-4 pb-2 border-b border-white/10 inline-block">
                                Company &amp; Support
                            </h4>
                            <ul className="space-y-2.5 text-sm">
                                <li>
                                    <Link href="/about" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        About SoftCents Systems
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/pricing" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        Pricing &amp; Plans
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/faq" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        Frequently Asked Questions
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/p/privacy" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        Privacy Policy
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/p/terms" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        Terms of Service
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/contact" className="hover:text-white hover:translate-x-1 inline-block transition">
                                        Contact Us
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        {/* Col 4: Newsletter */}
                        <div>
                            <h4 className="text-base font-bold text-white mb-4 pb-2 border-b border-white/10 inline-block">
                                Stay Connected
                            </h4>
                            <p className="text-sm text-neutral-400 mb-4 leading-relaxed">
                                Get platform feature releases, AI automation tips, and omnichannel updates directly to your inbox.
                            </p>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    alert('Thank you for subscribing to Connect360 updates!');
                                }}
                                className="flex gap-2"
                            >
                                <input
                                    type="email"
                                    required
                                    placeholder="yourname@gmail.com"
                                    className="w-full px-3.5 py-2.5 rounded-lg bg-white/5 border border-white/15 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#4876FF]"
                                />
                                <button
                                    type="submit"
                                    aria-label="Subscribe"
                                    className="px-4 py-2.5 rounded-lg text-white font-semibold transition hover:opacity-90 flex-shrink-0"
                                    style={{ background: 'linear-gradient(135deg, #4876FF, #2563eb)' }}
                                >
                                    <i className="fas fa-paper-plane"></i>
                                </button>
                            </form>
                            <div className="mt-4 flex items-center gap-2 text-xs text-neutral-400">
                                <i className="fas fa-shield-alt text-[#4876FF]"></i>
                                <span>100% Privacy. Zero spam.</span>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Row: Copyright */}
                    <div className="pt-6 sm:pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
                        <p>© {new Date().getFullYear()} Connect360. All rights reserved.</p>
                        <p className="flex items-center gap-2">
                            <span>A Product of</span>
                            <span className="font-semibold text-white">SoftCents Systems</span>
                        </p>
                    </div>
                </div>
            </footer>
        </div>
    );
}
