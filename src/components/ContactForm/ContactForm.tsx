'use client';

import { useState } from 'react';
import styles from '@/app/page.module.css';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, COL_LEADS } from '@/lib/firebase';
import type { NavVertical } from '@/lib/cms';

interface ContactFormProps {
  verticals: NavVertical[];
}

export default function ContactForm({ verticals }: ContactFormProps) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const form = e.currentTarget;
    const formData = new FormData(form);
    const payload = {
      name: (formData.get('name') as string) || '',
      email: (formData.get('email') as string) || '',
      phone: (formData.get('phone') as string) || '',
      enquiry_for: (formData.get('enquiringFor') as string) || '',
      enquiry_type: (formData.get('enquiryType') as string) || '',
      user_message: (formData.get('message') as string) || '',
      submitted_at: new Date().toISOString(),
    };

    try {
      const webhookUrl = process.env.NEXT_PUBLIC_GOOGLE_SHEETS_WEBHOOK_URL;
      let sentToSheets = false;
      let savedToFirestore = false;

      if (webhookUrl && !webhookUrl.includes('YOUR_SCRIPT_ID')) {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            // text/plain avoids a CORS preflight OPTIONS request on Google Apps Script Web Apps
            'Content-Type': 'text/plain',
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          throw new Error(`Webhook responded with status ${res.status}`);
        }
        sentToSheets = true;
      }

      // Optional backup copy in Firestore `leads` collection
      if (db) {
        try {
          await addDoc(collection(db, COL_LEADS), {
            ...payload,
            createdAt: serverTimestamp(),
          });
          savedToFirestore = true;
        } catch (firestoreErr) {
          console.warn('Firestore leads backup failed:', firestoreErr);
        }
      }

      if (!sentToSheets && !savedToFirestore) {
        throw new Error('Lead destination is not configured. Please set NEXT_PUBLIC_GOOGLE_SHEETS_WEBHOOK_URL.');
      }

      alert('Thank you! Your request has been received. We will get back to you shortly.');
      form.reset();
    } catch (error) {
      console.error('Contact submit failed:', error);
      alert('Submission failed. Please try again or contact us directly.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.formGroup}>
        <label htmlFor="name">Full Name</label>
        <input type="text" id="name" name="name" required placeholder="John Doe" />
      </div>
      <div className={styles.formGroup}>
        <label htmlFor="email">Email Address</label>
        <input type="email" id="email" name="email" required placeholder="john@example.com" />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="phone">Phone Number</label>
        <input type="tel" id="phone" name="phone" required placeholder="+1 123 456 7890" />
      </div>

      <div className={styles.formGroup}>
        <label>Who are you enquiring for?</label>
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <input type="radio" name="enquiringFor" value="myself" defaultChecked /> Myself
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <input type="radio" name="enquiringFor" value="organisation" /> Organisation
          </label>
        </div>
      </div>

      <div className={styles.formGroup}>
        <label>Type of Enquiry</label>
        <select
          name="enquiryType"
          defaultValue="services"
          style={{ backgroundColor: 'var(--card)', color: 'var(--foreground)', border: '1px solid var(--card-border)', borderRadius: '8px', padding: '0.75rem', cursor: 'pointer' }}
        >
          <option value="services">General Services</option>
          <option value="pricing">Pricing & Billing</option>
          {verticals.map(v => (
            <option key={v.id} value={v.name}>{v.name}</option>
          ))}
        </select>
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="message">Any additional details? (Optional)</label>
        <textarea id="message" name="message" rows={4} placeholder="Tell us about what you are looking for..." />
      </div>
      <button type="submit" className="btn btn-accent" disabled={loading}>
        {loading ? 'Sending...' : 'Send Request'}
      </button>
    </form>
  );
}
