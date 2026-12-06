import React, { useEffect, useState } from 'react';
import axios from 'axios';

export default function WhatsappPopUp({
  phone,
  listingId,
  startDate,
  endDate,
  image,
  imageAlt = 'Listing',
  title = 'Connect on WhatsApp',
  description = 'Chat directly with the registered host or realtor.',
  ctaLabel = 'Open WhatsApp',
  message,
  onClose,
}) {
  const [whatsAppPhone, setWhatsAppPhone] = useState(phone || '');

  useEffect(() => {
    setWhatsAppPhone(phone || '');
  }, [phone]);

  useEffect(() => {
    const fetchListing = async () => {
      if (!listingId || phone) return;

      const API_URL = (import.meta.env.VITE_API_URL || '').trim();
      const TOURISM_API = `${API_URL}/api/tourism-entities`;
      const token = localStorage.getItem('access_token');

      try {
        const endpoint = `${TOURISM_API}/accommodationprovider_listings/${listingId}`;
        const response = await axios.get(endpoint, {
          withCredentials: true,
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

        const listing = response.data?.data;
        const number =
          listing?.whatsapp_contact ||
          listing?.contact_whatsapp ||
          listing?.whatsappContact;

        if (number) setWhatsAppPhone(number);
      } catch (err) {
        console.error('Failed to load accommodationprovider_listings', err);
      }
    };

    fetchListing();
  }, [listingId, phone]);

  const outboundMessage = message || (
    startDate || endDate
      ? `Hi, I am interested in booking for ${startDate || '[start date]'} to ${endDate || '[end date]'}.`
      : 'Hi, I would like more details about this listing.'
  );

  const cleanPhone = String(whatsAppPhone || '').replace(/[^\d]/g, '');
  const whatsappUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(outboundMessage)}`
    : null;

  return (
    <div style={styles.overlay}>
      <div style={styles.card}>
        {onClose ? (
          <button type="button" style={styles.closeBtn} onClick={onClose}>
            X
          </button>
        ) : null}

        {image ? <img src={image} alt={imageAlt} style={styles.image} /> : null}

        <h3 style={styles.title}>{title}</h3>
        <p style={styles.description}>{description}</p>

        <div style={styles.phoneCard}>
          <div style={styles.phoneLabel}>Registered WhatsApp</div>
          <div style={styles.phoneValue}>{whatsAppPhone || 'Unavailable'}</div>
        </div>

        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={styles.button}
          >
            {ctaLabel}
          </a>
        ) : (
          <div style={styles.unavailableText}>WhatsApp contact unavailable for this listing.</div>
        )}
      </div>
    </div>
  );
}

const styles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3000,
    padding: '16px',
  },
  card: {
    position: 'relative',
    width: '100%',
    maxWidth: 360,
    background: '#ffffff',
    borderRadius: 14,
    padding: 20,
    boxShadow: '0 12px 30px rgba(0,0,0,0.15)',
    textAlign: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 10,
    right: 12,
    border: 'none',
    background: 'transparent',
    fontSize: 18,
    cursor: 'pointer',
    color: '#555',
  },
  image: {
    width: '100%',
    maxHeight: 180,
    objectFit: 'cover',
    borderRadius: 10,
    marginBottom: 12,
  },
  title: {
    margin: '10px 0 6px',
    fontSize: 20,
    fontWeight: 700,
    color: '#222',
  },
  description: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  phoneCard: {
    borderRadius: 12,
    border: '1px solid #d1fae5',
    background: '#f0fdf4',
    padding: '12px 14px',
    marginBottom: 16,
  },
  phoneLabel: {
    fontSize: 12,
    fontWeight: 700,
    color: '#166534',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  phoneValue: {
    fontSize: 18,
    fontWeight: 700,
    color: '#14532d',
    wordBreak: 'break-word',
  },
  button: {
    display: 'inline-block',
    width: '100%',
    padding: '12px 14px',
    background: '#25D366',
    color: '#fff',
    fontWeight: 600,
    borderRadius: 8,
    textDecoration: 'none',
  },
  unavailableText: {
    fontSize: 13,
    color: '#6b7280',
  },
};
