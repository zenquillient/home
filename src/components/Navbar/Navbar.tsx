'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import styles from './Navbar.module.css';
import type { NavVertical } from '@/lib/cms';

interface NavbarProps {
  verticals: NavVertical[];
  logoUrl?: string | null;
}

function scrollToContactSection(focusInput = true): boolean {
  const target = document.getElementById('contact');
  if (!target) return false;

  target.scrollIntoView({ behavior: 'smooth', block: 'start' });

  if (typeof window !== 'undefined' && window.location.hash !== '#contact') {
    window.history.replaceState(null, '', '/#contact');
  }

  if (focusInput) {
    const firstInput = target.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      'input[name="name"], input:not([type="hidden"]), textarea'
    );
    if (firstInput) {
      window.setTimeout(() => {
        firstInput.focus({ preventScroll: true });
      }, 450);
    }
  }
  return true;
}

export default function Navbar({ verticals, logoUrl }: NavbarProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // When navigating from another route to /#contact, wait until #contact mounts (post-skeleton) and scroll smoothly
  useEffect(() => {
    if (pathname !== '/' || typeof window === 'undefined' || window.location.hash !== '#contact') {
      return;
    }

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 20;
    let timerId: number | undefined;

    const tryScroll = () => {
      if (cancelled) return;
      if (scrollToContactSection(false)) return;
      attempts += 1;
      if (attempts < maxAttempts) {
        timerId = window.setTimeout(tryScroll, 100);
      }
    };

    tryScroll();

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [pathname]);

  const handleGetStartedClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      setIsOpen(false);
      if (pathname === '/') {
        e.preventDefault();
        scrollToContactSection(true);
      }
    },
    [pathname]
  );

  const navLinks = [
    { name: 'Home', href: '/' },
    ...verticals.map(v => ({ name: v.name, href: v.href })),
    { name: 'Blog', href: '/blog' },
  ];

  return (
    <nav className={`${styles.navbar} ${isScrolled ? styles.scrolled : ''}`}>
      <div className={`container ${styles.container}`}>
        <Link href="/" className={styles.logo} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {logoUrl ? (
            <div style={{ position: 'relative', height: '40px', width: '160px', display: 'flex', alignItems: 'center' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoUrl} alt="Logo" style={{ maxHeight: '40px', maxWidth: '160px', objectFit: 'contain', objectPosition: 'left center' }} />
            </div>
          ) : (
            <div>Zen<span>quillient</span></div>
          )}
        </Link>

        {/* Desktop Links */}
        <ul className={styles.desktopNav}>
          {navLinks.map((link) => (
            <li key={link.name}>
              <Link href={link.href} className={styles.navLink}>
                {link.name}
              </Link>
            </li>
          ))}
        </ul>

        {/* Action Button */}
        <div className={styles.navActions}>
          <Link href="/#contact" className="btn btn-primary" onClick={handleGetStartedClick}>
            Get Started
          </Link>
          <button
            className={styles.mobileMenuBtn}
            onClick={() => setIsOpen(!isOpen)}
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
          >
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className={styles.mobileNav}>
          <ul>
            {navLinks.map((link) => (
              <li key={link.name}>
                <Link
                  href={link.href}
                  className={styles.mobileNavLink}
                  onClick={() => setIsOpen(false)}
                >
                  {link.name}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/#contact"
                className={`btn btn-primary ${styles.mobileBtn}`}
                onClick={handleGetStartedClick}
              >
                Get Started
              </Link>
            </li>
          </ul>
        </div>
      )}
    </nav>
  );
}
