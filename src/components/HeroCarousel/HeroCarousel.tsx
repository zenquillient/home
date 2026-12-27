'use client';

import { useState, useEffect } from 'react';
import styles from './HeroCarousel.module.css';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

interface Slide {
  title: string;
  subtitle: string;
  img: string;
  href?: string;
  buttonText?: string;
  buttonLink?: string;
}

export default function HeroCarousel({ slides, globalShowNames = true, globalShowButtons = true }: { slides: Slide[], globalShowNames?: boolean, globalShowButtons?: boolean }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length, activeSlide]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    const touchEnd = e.changedTouches[0].clientX;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > 50;
    const isRightSwipe = distance < -50;

    if (isLeftSwipe) {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    } else if (isRightSwipe) {
      setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
    }
    setTouchStart(null);
  };

  const handleNext = () => setActiveSlide((prev) => (prev + 1) % slides.length);
  const handlePrev = () => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);

  return (
    <section 
      className={styles.hero}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {slides.map((slide, index) => {
          const isUrl = slide.img.startsWith('http') || slide.img.startsWith('data:image/');
          return (
            <div
              key={index}
              className={`${styles.slide} ${index === activeSlide ? styles.active : ''}`}
            >
              {isUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={slide.img}
                  alt={slide.title}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
                />
              ) : (
                <div style={{ position: 'absolute', inset: 0, background: slide.img }} />
              )}
              <div className={`container ${styles.heroContent}`} style={{ position: 'relative', zIndex: 10 }}>
                {globalShowNames && (
                  <>
                    <h1 className="title-gradient" style={{ color: "var(--foreground)" }}>{slide.title}</h1>
                    <p style={{ color: "var(--foreground)" }}>{slide.subtitle}</p>
                  </>
                )}
                {slide.buttonLink ? (
                  <Link href={slide.buttonLink} className="btn btn-primary">
                    {slide.buttonText || "Learn More"} <ChevronRight size={18} />
                  </Link>
                ) : (
                  globalShowButtons && (
                    <Link href={slide.href || "#"} className="btn btn-primary" style={{ display: slide.href ? "inline-flex" : "none" }}>
                      Learn More <ChevronRight size={18} />
                    </Link>
                  )
                )}
              </div>
            </div>
          );
        })}


      {slides.length > 1 && (
        <>
          <button className={styles.arrowLeft} onClick={handlePrev} aria-label="Previous Slide">
            <ChevronRight size={24} style={{ transform: 'rotate(180deg)' }} />
          </button>
          <button className={styles.arrowRight} onClick={handleNext} aria-label="Next Slide">
            <ChevronRight size={24} />
          </button>


        </>
      )}
    </section>
  );
}
