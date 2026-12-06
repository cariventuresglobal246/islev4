// src/AccommodationProvider.jsx
import React, { useState, useEffect, useMemo } from "react";
import { BarChart3, BedDouble, BookOpenCheck, CalendarDays, Camera, CircleDollarSign, ClipboardList, Home, MapPin, MessageSquareQuote, ScrollText, ShieldCheck, Sparkles, Star, Wifi } from "lucide-react";

const T = {
  surface: "var(--theme-surface)",
  surfaceStrong: "var(--theme-surface-strong)",
  text: "var(--theme-text)",
  textMuted: "var(--theme-text-muted)",
  border: "var(--theme-border)",
  accent: "var(--theme-accent)",
  accentSoft: "var(--theme-accent-soft)",
  shadow: "var(--theme-shadow)",
};

const HOTEL_PROVIDER_TYPE = "hotel";
const REALTOR_PROVIDER_TYPE = "realtor";
const HOTEL_LISTING_TYPE = "Hotel Room";
const REALTOR_LISTING_TYPES = ["Short Term Booking", "Property for Sale", "Land for Sale"];
const HOTEL_ROOM_TYPE_OPTIONS = ["Standard Room", "Deluxe Room", "Suite", "Family Room", "Accessible Room"];
const REALTOR_ROOM_TYPE_OPTIONS = {
  "Short Term Booking": ["Apartment", "House", "Villa", "Guesthouse", "Condo"],
  "Property for Sale": ["Apartment", "House", "Villa", "Townhouse", "Condo", "Commercial"],
  "Land for Sale": ["Residential Lot", "Commercial Lot", "Agricultural Land", "Development Parcel"],
};

const normalizeChoice = (value) => String(value || "").trim().toLowerCase();

const getAccommodationProviderMode = (user) => {
  const providerType = normalizeChoice(
    user?.accommodation_provider_type ||
      user?.provider_type ||
      user?.accommodation_type
  );

  if (
    providerType === REALTOR_PROVIDER_TYPE ||
    providerType === "short term rentals" ||
    providerType === "long term rentals" ||
    providerType === "for sale"
  ) {
    return REALTOR_PROVIDER_TYPE;
  }

  return HOTEL_PROVIDER_TYPE;
};

const getRoomTypeOptions = (providerMode, listingType) => {
  if (providerMode === HOTEL_PROVIDER_TYPE) return HOTEL_ROOM_TYPE_OPTIONS;
  return REALTOR_ROOM_TYPE_OPTIONS[listingType] || REALTOR_ROOM_TYPE_OPTIONS["Short Term Booking"];
};

const getDefaultAccommodationDraft = (providerMode) => {
  const propertyType =
    providerMode === HOTEL_PROVIDER_TYPE ? HOTEL_LISTING_TYPE : REALTOR_LISTING_TYPES[0];

  return {
    title: "",
    propertyType,
    roomType: getRoomTypeOptions(providerMode, propertyType)[0],
    description: "",
    neighborhoodOverview: "",
    style: "",
    country: "",
    city: "",
    neighborhood: "",
    address: "",
    parking: "Free Parking",
    mapUrl: "",
    maxGuests: 2,
    bedrooms: 1,
    beds: 1,
    bathrooms: 1,
    wifi: false,
    ac: false,
    kitchen: false,
    tv: false,
    pool: false,
    washer: false,
    firstAid: false,
    smokeDetector: false,
    checkInTime: "15:00",
    checkOutTime: "11:00",
    smoking: false,
    pets: false,
    events: false,
    price: "",
    cleaningFee: "",
    currency: "USD",
    minStay: 1,
    cancellation: "Flexible",
    coverPhoto: "",
    whatsappContact: "",
    galleryPhotos: "",
  };
};

export default function AccommodationProvider({ fetchAPI, user, activeTab, S }) {
  const entityId = user?.entity_id || user?.id || null;
  const providerMode = useMemo(() => getAccommodationProviderMode(user), [user]);
  const isHotelProvider = providerMode === HOTEL_PROVIDER_TYPE;
  const isRealtorProvider = providerMode === REALTOR_PROVIDER_TYPE;
  
  // --- STATE ---
  const [bookings, setBookings] = useState([]);
  const [accommodations, setAccommodations] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [advice, setAdvice] = useState([]);
  const [actionPlans, setActionPlans] = useState([]);

  // --- REVIEW FORM BUILDER STATE ---
  const [reviewQuestions, setReviewQuestions] = useState([]);
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newQuestionType, setNewQuestionType] = useState("yes_no");

  // --- FORM STATE ---
  const [newAcc, setNewAcc] = useState(() => getDefaultAccommodationDraft(providerMode));

  // --- CALENDAR STATE (Flattened Primitives) ---
  const [calendarFilter, setCalendarFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table");
  const [calendarLayout, setCalendarLayout] = useState("month");
  
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());

  useEffect(() => {
    setNewAcc((prev) => {
      const propertyType =
        providerMode === HOTEL_PROVIDER_TYPE
          ? HOTEL_LISTING_TYPE
          : REALTOR_LISTING_TYPES.includes(prev.propertyType)
            ? prev.propertyType
            : REALTOR_LISTING_TYPES[0];
      const roomTypeOptions = getRoomTypeOptions(providerMode, propertyType);
      const roomType = roomTypeOptions.includes(prev.roomType) ? prev.roomType : roomTypeOptions[0];

      if (prev.propertyType === propertyType && prev.roomType === roomType) return prev;
      return { ...prev, propertyType, roomType };
    });
  }, [providerMode]);

  // --- LOAD DATA ---
  useEffect(() => {
    const load = async () => {
      if (!user) return;
      const [bk, acc, rev, adv, plans] = await Promise.all([
        fetchAPI("/accommodationprovider_bookings"),
        fetchAPI("/accommodationprovider_listings"),
        fetchAPI("/accommodationprovider_reviews"),
        fetchAPI("/entity_ai_advice?category=accommodation"),
        fetchAPI("/entity_ai_advice?category=action_plan_acc"),
      ]);
      if (bk) setBookings(bk);
      if (acc) setAccommodations(acc);
      if (rev) setReviews(rev);
      if (adv) setAdvice(adv);
      if (plans) setActionPlans(plans);
    };
    load();
  }, [fetchAPI, user]);

  const accommodationById = useMemo(() => {
    const map = new Map();
    accommodations.forEach((a) => {
      if (a?.id) map.set(a.id, a);
    });
    return map;
  }, [accommodations]);

  const bookingRows = useMemo(() => {
    return bookings.map((b) => {
      const listing =
        accommodationById.get(b.listing_id) ||
        accommodationById.get(b.accommodation_id) ||
        accommodationById.get(b.listingId) ||
        null;

      const normalizeDate = (v) => {
        const s = String(v || "");
        return s.length >= 10 ? s.slice(0, 10) : s;
      };

      const checkIn = normalizeDate(b.check_in || b.check_in_date || b.start_date || "");
      const checkOut = normalizeDate(b.check_out || b.check_out_date || b.end_date || "");

      return {
        id: b.id,
        guest: b.guest_name || b.guest || "Guest",
        type: b.booking_type || b.type || "Short-term",
        checkIn,
        checkOut,
        status: b.status || (b.confirmed === false ? "Pending" : "Confirmed"),
        accommodation: b.accommodation_name || listing?.title || "Listing",
        check_in: checkIn,
        check_out: checkOut,
      };
    });
  }, [bookings, accommodationById]);

  // --- DERIVED STATE ---
  const analytics = useMemo(() => {
    const confirmed = bookingRows.filter((b) => b.status === "Confirmed").length;
    const pending = bookingRows.filter((b) => b.status === "Pending").length;
    return {
      confirmed,
      pending,
      occupancyHint: Math.min(98, 55 + confirmed * 9),
      avgRating: 4.7,
      topListing: accommodations[0]?.title || "N/A",
    };
  }, [bookingRows, accommodations]);

  const calendarRows = useMemo(() => {
    const rows = bookingRows
      .filter((b) => !!b.checkIn && !!b.checkOut)
      .map((b) => ({
        id: b.id,
        guest: b.guest,
        range: `${b.checkIn} -> ${b.checkOut}`,
        check_in: b.checkIn,
        check_out: b.checkOut,
        status: b.status,
        bucket: b.status === "Pending" ? "Potential Guests" : "Current/Upcoming Guests",
        accommodation: b.accommodation || "Unknown Unit",
      }));
    if (calendarFilter === "Potential Guests") return rows.filter((r) => r.bucket === "Potential Guests");
    if (calendarFilter === "Current/Upcoming Guests") return rows.filter((r) => r.bucket === "Current/Upcoming Guests");
    return rows;
  }, [bookingRows, calendarFilter]);

  const currentListingType = isHotelProvider ? HOTEL_LISTING_TYPE : newAcc.propertyType;
  const roomTypeOptions = useMemo(
    () => getRoomTypeOptions(providerMode, currentListingType),
    [providerMode, currentListingType]
  );
  const isBookableListing =
    isHotelProvider || normalizeChoice(currentListingType) === normalizeChoice("Short Term Booking");
  const isLandListing = normalizeChoice(currentListingType) === normalizeChoice("Land for Sale");
  const listingCardTitle = isHotelProvider ? "Add Room" : "Add New Listing";
  const listingTableTitle = isHotelProvider ? "Your Rooms" : "Your Listings";
  const listingTitleLabel = isHotelProvider ? "Room Title" : "Listing Title";
  const propertyTypeLabel = isHotelProvider ? "Property Type" : "Listing Type";
  const roomTypeLabel = isHotelProvider
    ? "Room Type"
    : isLandListing
      ? "Land Type"
      : "Property Style";
  const priceLabel = isBookableListing ? "Nightly Rate" : "Asking Price";

  const handlePropertyTypeChange = (value) => {
    setNewAcc((prev) => {
      const nextType = REALTOR_LISTING_TYPES.includes(value) ? value : REALTOR_LISTING_TYPES[0];
      const nextRoomType = getRoomTypeOptions(providerMode, nextType)[0];
      const wasLandListing = normalizeChoice(prev.propertyType) === normalizeChoice("Land for Sale");
      const isNextLandListing = normalizeChoice(nextType) === normalizeChoice("Land for Sale");

      return {
        ...prev,
        propertyType: nextType,
        roomType: nextRoomType,
        maxGuests:
          isNextLandListing ? 0 : (wasLandListing && Number(prev.maxGuests) === 0 ? 2 : prev.maxGuests),
        bedrooms:
          isNextLandListing ? 0 : (wasLandListing && Number(prev.bedrooms) === 0 ? 1 : prev.bedrooms),
        beds:
          isNextLandListing ? 0 : (wasLandListing && Number(prev.beds) === 0 ? 1 : prev.beds),
        bathrooms:
          isNextLandListing ? 0 : (wasLandListing && Number(prev.bathrooms) === 0 ? 1 : prev.bathrooms),
      };
    });
  };

  // --- ACTIONS ---
  const handleAddAccommodation = async (e) => {
    e?.preventDefault();
    const title = (newAcc.title || "").trim();
    const priceNum = Number(String(newAcc.price || "").replace(/[^\d.]/g, ""));
    const cleaningNum = Number(String(newAcc.cleaningFee || "0").replace(/[^\d.]/g, ""));
    
    if (!title || !priceNum) {
      alert("Please enter at least a title and a price.");
      return;
    }

    const galleryArr = String(newAcc.galleryPhotos || "")
      .split(/[\n,]+/g)
      .map(s => s.trim())
      .filter(Boolean);

    const payload = {
      entity_id: entityId,
      title: title,
      property_type: currentListingType,
      room_type: newAcc.roomType || roomTypeOptions[0],
      description: newAcc.description,
      neighborhood_overview: newAcc.neighborhoodOverview,
      house_style: newAcc.style,
      country: newAcc.country,
      city: newAcc.city,
      neighborhood: newAcc.neighborhood,
      address: newAcc.address,
      parking_type: newAcc.parking,
      map_url: newAcc.mapUrl,
      max_guests: Number(newAcc.maxGuests),
      bedrooms: Number(newAcc.bedrooms),
      beds: Number(newAcc.beds),
      bathrooms: Number(newAcc.bathrooms),
      wifi: newAcc.wifi,
      ac: newAcc.ac,
      kitchen: newAcc.kitchen,
      tv: newAcc.tv,
      pool: newAcc.pool,
      washer: newAcc.washer,
      first_aid: newAcc.firstAid,
      smoke_detector: newAcc.smokeDetector,
      check_in_time: isBookableListing ? newAcc.checkInTime : null,
      check_out_time: isBookableListing ? newAcc.checkOutTime : null,
      smoking_allowed: isBookableListing ? newAcc.smoking : false,
      pets_allowed: isBookableListing ? newAcc.pets : false,
      events_allowed: isBookableListing ? newAcc.events : false,
      price_night: priceNum,
      cleaning_fee: cleaningNum,
      currency: newAcc.currency,
      min_stay: Number(newAcc.minStay),
      cancellation_policy: newAcc.cancellation,
      cover_photo: newAcc.coverPhoto,
      whatsapp_contact: newAcc.whatsappContact,
      gallery_photos: galleryArr.length ? galleryArr : null, 
      active: true
    };

    const res = await fetchAPI("/accommodationprovider_listings", "POST", payload);
    if (res) {
      setAccommodations((prev) => [res, ...prev]);
      setNewAcc(getDefaultAccommodationDraft(providerMode));
      alert(isHotelProvider ? "Room Added Successfully!" : "Listing Published Successfully!");
    }
  };

  const updateField = (field, value) => {
    setNewAcc(prev => ({ ...prev, [field]: value }));
  };

  const handleAddReviewQuestion = (e) => {
    e?.preventDefault();
    if (!newQuestionText.trim()) return;
    setReviewQuestions([...reviewQuestions, { id: Date.now(), text: newQuestionText, type: newQuestionType }]);
    setNewQuestionText("");
  };

  const handleRemoveReviewQuestion = (id) => {
    setReviewQuestions(reviewQuestions.filter(q => q.id !== id));
  };

  const handleSaveReviewForm = async (e) => {
    e?.preventDefault();
    if (reviewQuestions.length === 0) {
      alert("Please add at least one question before saving.");
      return;
    }

    try {
      const payload = { questions: reviewQuestions };
      const res = await fetchAPI("/accommodation_review_templates", "POST", payload);
      
      if (res) {
        alert("Review form template saved! You can now share your link with guests.");
      } else {
        alert("Failed to save the form. Please check your console.");
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while saving.");
    }
  };

  // --- PRIMITIVE CALENDAR HANDLERS ---
  const handleNextMonth = (e) => {
    e?.preventDefault();
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear(calYear + 1);
    } else {
      setCalMonth(calMonth + 1);
    }
  };

  const handlePrevMonth = (e) => {
    e?.preventDefault();
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear(calYear - 1);
    } else {
      setCalMonth(calMonth - 1);
    }
  };

  const handleNextYear = (e) => {
    e?.preventDefault();
    setCalYear(calYear + 1);
  };

  const handlePrevYear = (e) => {
    e?.preventDefault();
    setCalYear(calYear - 1);
  };

  // --- RENDERERS ---

  if (activeTab === "Bookings") {
    return (
      <>
        <div style={S.card}>
          <div style={{ display: "flex", gap: 12, justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 260px" }}><CardTitle icon={ClipboardList} label="Bookings" S={S} /><div style={S.muted}>Live data from DB.</div></div>
            <div style={{ ...S.pill, marginLeft: "auto" }}>Confirmed: {analytics.confirmed} • Pending: {analytics.pending}</div>
          </div>
          <div style={{ marginTop: 10 }}>
            <SmartTable
              S={S}
              columns={["Guest", "Type", "Check In", "Check Out", "Status", "Accommodation"]}
              rows={bookingRows}
            />
          </div>
        </div>

        <div style={S.card}>
          <CardTitle icon={Home} label={listingCardTitle} S={S} large />
          
          <SectionHeader title="Basic Details" icon={BookOpenCheck} S={S} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 30, marginBottom: 32 }}>
            <InputGroup label={listingTitleLabel} value={newAcc.title} onChange={v=>updateField('title', v)} S={S} />
            <SelectGroup
              label={propertyTypeLabel}
              value={currentListingType}
              onChange={handlePropertyTypeChange}
              options={isHotelProvider ? [HOTEL_LISTING_TYPE] : REALTOR_LISTING_TYPES}
              disabled={isHotelProvider}
              S={S}
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 30, marginBottom: 32 }}>
            <SelectGroup label={roomTypeLabel} value={newAcc.roomType} onChange={v=>updateField('roomType', v)} options={roomTypeOptions} S={S} />
            <InputGroup label="House Style (Optional)" placeholder="e.g. Modern, Colonial" value={newAcc.style} onChange={v=>updateField('style', v)} S={S} />
          </div>
          {isRealtorProvider && (
            <div style={{ marginBottom: 24, padding: 14, borderRadius: 12, border: `1px solid ${T.border}`, background: T.surfaceStrong, color: T.text }}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>Realtor Mode</div>
              <div style={{ ...S.muted, fontSize: 13 }}>
                Create short-term stay listings, property-for-sale listings, or land-for-sale listings.
                Sale listings stay out of traveler stay selection and booking flows.
              </div>
            </div>
          )}
          <div style={{ marginBottom: 32 }}>
             <div style={{...S.muted, marginBottom: 8}}>Description</div>
             <textarea 
               style={{...S.input, height: 110, resize:'vertical', fontFamily:'inherit', lineHeight: '1.5'}} 
               value={newAcc.description} 
               onChange={(e) => updateField('description', e.target.value)} 
               placeholder="Tell guests what makes your place unique..."
             />
          </div>

          <div style={{ marginBottom: 32 }}>
            <InputGroup
              label="WhatsApp Contact"
              placeholder="+1 246 555 1234"
              value={newAcc.whatsappContact}
              onChange={v=>updateField('whatsappContact', v)}
              S={S}
            />
          </div>

          <SectionHeader title="Location" icon={MapPin} S={S} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 30, marginBottom: 32 }}>
            <InputGroup label="Country" value={newAcc.country} onChange={v=>updateField('country', v)} S={S} />
            <InputGroup label="City" value={newAcc.city} onChange={v=>updateField('city', v)} S={S} />
            <InputGroup label="Neighborhood" value={newAcc.neighborhood} onChange={v=>updateField('neighborhood', v)} S={S} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 30, marginBottom: 32 }}>
            <InputGroup label="Address (Hidden pre-booking)" value={newAcc.address} onChange={v=>updateField('address', v)} S={S} />
            <SelectGroup label="Parking" value={newAcc.parking} onChange={v=>updateField('parking', v)} options={["Free Parking","Paid Parking","Street Parking","No Parking"]} S={S} />
          </div>

          <div style={{ marginBottom: 32 }}>
            <InputGroup 
              label="Google Maps Link (Share Link or Embed URL)" 
              placeholder="e.g. https://maps.app.goo.gl/..." 
              value={newAcc.mapUrl} 
              onChange={v=>updateField('mapUrl', v)} 
              S={S} 
            />
            <div style={{ fontSize: 13, color: "var(--theme-text-muted)", marginTop: 6 }}>
              Go to Google Maps → Share → Copy Link
            </div>
          </div>

          <SectionHeader title="Capacity & Layout" icon={BedDouble} S={S} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 30, marginBottom: 32 }}>
            <InputGroup label="Max Guests" type="number" value={newAcc.maxGuests} onChange={v=>updateField('maxGuests', v)} S={S} />
            <InputGroup label="Bedrooms" type="number" value={newAcc.bedrooms} onChange={v=>updateField('bedrooms', v)} S={S} />
            <InputGroup label="Beds" type="number" value={newAcc.beds} onChange={v=>updateField('beds', v)} S={S} />
            <InputGroup label="Bathrooms" type="number" value={newAcc.bathrooms} onChange={v=>updateField('bathrooms', v)} S={S} />
          </div>

          <SectionHeader title="Amenities" icon={Wifi} S={S} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20, marginBottom: 32 }}>
            <Checkbox label="Wi-Fi" checked={newAcc.wifi} onChange={v=>updateField('wifi', v)} />
            <Checkbox label="A/C" checked={newAcc.ac} onChange={v=>updateField('ac', v)} />
            <Checkbox label="Kitchen" checked={newAcc.kitchen} onChange={v=>updateField('kitchen', v)} />
            <Checkbox label="TV" checked={newAcc.tv} onChange={v=>updateField('tv', v)} />
            <Checkbox label="Pool" checked={newAcc.pool} onChange={v=>updateField('pool', v)} />
            <Checkbox label="Washer" checked={newAcc.washer} onChange={v=>updateField('washer', v)} />
            <Checkbox label="First Aid" checked={newAcc.firstAid} onChange={v=>updateField('firstAid', v)} />
            <Checkbox label="Smoke Detector" checked={newAcc.smokeDetector} onChange={v=>updateField('smokeDetector', v)} />
          </div>

          {isBookableListing && (
            <>
              <SectionHeader title="House Rules" icon={ShieldCheck} S={S} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 30, marginBottom: 32 }}>
                <InputGroup label="Check-in Time" type="time" value={newAcc.checkInTime} onChange={v=>updateField('checkInTime', v)} S={S} />
                <InputGroup label="Check-out Time" type="time" value={newAcc.checkOutTime} onChange={v=>updateField('checkOutTime', v)} S={S} />
              </div>
              <div style={{ display: "flex", gap: 40, marginBottom: 32 }}>
                <Checkbox label="Smoking Allowed" checked={newAcc.smoking} onChange={v=>updateField('smoking', v)} />
                <Checkbox label="Pets Allowed" checked={newAcc.pets} onChange={v=>updateField('pets', v)} />
                <Checkbox label="Events Allowed" checked={newAcc.events} onChange={v=>updateField('events', v)} />
              </div>
            </>
          )}

          <SectionHeader title="Pricing" icon={CircleDollarSign} S={S} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 30, marginBottom: 32 }}>
            <InputGroup label={priceLabel} placeholder="$0.00" value={newAcc.price} onChange={v=>updateField('price', v)} S={S} />
            <InputGroup label="Cleaning Fee" placeholder="$0.00" value={newAcc.cleaningFee} onChange={v=>updateField('cleaningFee', v)} S={S} />
            <SelectGroup label="Currency" value={newAcc.currency} onChange={v=>updateField('currency', v)} options={["USD","BBD", "EUR", "GBP"]} S={S} />
          </div>

          <SectionHeader title="Photos" icon={Camera} S={S} />
          <div style={{marginBottom: 40}}>
            <InputGroup label="Cover Photo URL" placeholder="https://..." value={newAcc.coverPhoto} onChange={v=>updateField('coverPhoto', v)} S={S} />
            
            <div style={{ marginTop: 20 }}>
              <div style={{...S.muted, marginBottom: 8}}>Gallery Photo URLs (comma or new line separated)</div>
              <textarea 
                style={{...S.input, height: 110, resize:'vertical', fontFamily:'inherit', lineHeight: '1.5'}} 
                value={newAcc.galleryPhotos} 
                onChange={(e) => updateField('galleryPhotos', e.target.value)} 
                placeholder={"https://image1.jpg\nhttps://image2.jpg"}
              />
            </div>
          </div>

          <div style={{ marginTop: 20, display: "flex", justifyContent: "flex-end", borderTop:'1px solid var(--theme-border)', paddingTop: 25 }}>
            <button type="button" style={{...S.btnPrimary, fontSize: 14, padding: "14px 36px"}} onClick={handleAddAccommodation}>
              {isHotelProvider ? "Publish Room" : "Publish Listing"}
            </button>
          </div>
        </div>

        <div style={S.card}>
          <CardTitle icon={BedDouble} label={listingTableTitle} S={S} />
          <SmartTable 
            S={S} 
            columns={["Title", "Property Type", "Room Type", "Price", "Photos", "Active"]} 
            rows={accommodations.map((a) => ({
              ...a, 
              title: a.title || "Untitled",
              property_type: a.property_type || "N/A",
              room_type: a.room_type || "N/A",
              price: a.price_night
                ? "$" + a.price_night + ((normalizeChoice(a.property_type) === normalizeChoice("Property for Sale") || normalizeChoice(a.property_type) === normalizeChoice("Land for Sale")) ? "" : "/night")
                : "N/A", 
              photos: Array.isArray(a.gallery_photos) ? `${a.gallery_photos.length} photos` : "—",
              active: a.active ? "Active" : "Inactive" 
            }))} 
          />
        </div>
      </>
    );
  }

  if (activeTab === "Calendar") {
    return (
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 20 }}>
          <CardTitle icon={CalendarDays} label="Calendar" S={S} />
          
          <div style={{display:'flex', gap: 12}}>
            <div style={{display:'flex', background: 'var(--theme-surface-strong)', borderRadius: 10, padding: 3, border: '1px solid var(--theme-border)'}}>
              <button 
                type="button"
                onClick={(e) => { e.preventDefault(); setViewMode("table"); }}
                style={{
                  border:'none', borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer",
                  background: viewMode === "table" ? "var(--theme-surface)" : "transparent",
                  color: viewMode === "table" ? "var(--theme-text)" : "var(--theme-text-muted)",
                  boxShadow: viewMode === "table" ? "var(--theme-shadow)" : "none"
                }}
              >
                Table
              </button>
              <button 
                type="button"
                onClick={(e) => { e.preventDefault(); setViewMode("calendar"); }}
                style={{
                  border:'none', borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer",
                  background: viewMode === "calendar" ? "var(--theme-surface)" : "transparent",
                  color: viewMode === "calendar" ? "var(--theme-text)" : "var(--theme-text-muted)",
                  boxShadow: viewMode === "calendar" ? "var(--theme-shadow)" : "none"
                }}
              >
                Calendar
              </button>
            </div>

            {viewMode === "calendar" ? (
              <div style={{display:'flex', background: 'var(--theme-surface-strong)', borderRadius: 10, padding: 3, border: '1px solid var(--theme-border)'}}>
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); setCalendarLayout("month"); }}
                  style={{
                    border:'none', borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer",
                    background: calendarLayout === "month" ? "var(--theme-surface)" : "transparent",
                    color: calendarLayout === "month" ? "var(--theme-text)" : "var(--theme-text-muted)",
                    boxShadow: calendarLayout === "month" ? "var(--theme-shadow)" : "none"
                  }}
                >
                  Month
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); setCalendarLayout("year"); }}
                  style={{
                    border:'none', borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer",
                    background: calendarLayout === "year" ? "var(--theme-surface)" : "transparent",
                    color: calendarLayout === "year" ? "var(--theme-text)" : "var(--theme-text-muted)",
                    boxShadow: calendarLayout === "year" ? "var(--theme-shadow)" : "none"
                  }}
                >
                  Year
                </button>
              </div>
            ) : null}

            <div style={S.row}>
              {["All", "Potential Guests", "Current/Upcoming Guests"].map(f => (
                <button 
                  key={f} 
                  type="button"
                  style={calendarFilter === f ? S.btnPrimary : S.btn} 
                  onClick={(e) => { e.preventDefault(); setCalendarFilter(f); }}
                >
                  {f === "All" ? "All" : f.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {viewMode === "table" ? (
          <SmartTable S={S} columns={["Bucket", "Guest", "Range", "Status", "Accommodation"]} rows={calendarRows} />
        ) : (
          calendarLayout === "year" ? (
            <YearCalendarGrid 
              bookings={calendarRows} 
              currentYear={calYear}
              onNextYear={handleNextYear}
              onPrevYear={handlePrevYear}
              S={S} 
            />
          ) : (
            <CalendarGrid
              bookings={calendarRows}
              currentYear={calYear}
              currentMonth={calMonth}
              onNextMonth={handleNextMonth}
              onPrevMonth={handlePrevMonth}
              S={S}
            />
          )
        )}
      </div>
    );
  }

  if (activeTab === "Reviews") {
    return (
      <>
        <div style={S.card}>
          <CardTitle icon={MessageSquareQuote} label="Reviews" S={S} />
          {reviews.length === 0 && <div style={S.muted}>No Data</div>}
          {reviews.map(r => (
            <div key={r.id} style={{border:`1px solid ${T.border}`, background: T.surfaceStrong, color: T.text, padding:10, marginBottom:10, borderRadius:8}}>
              <b>{r.reviewer_name}</b>: {r.text}
            </div>
          ))}
        </div>

        <div style={{...S.card, marginTop: 20}}>
          <CardTitle icon={ScrollText} label="Custom Review Form Builder" S={S} />
          <p style={{...S.muted, marginBottom: 20}}>Build a custom feedback form to send to your guests after their stay.</p>

          <div style={{ display: "flex", gap: 15, marginBottom: 20, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div style={{ flex: 2 }}>
              <InputGroup 
                label="Question Text" 
                value={newQuestionText} 
                onChange={setNewQuestionText} 
                placeholder="e.g., Was the Wi-Fi speed sufficient?" 
                S={S} 
              />
            </div>
            <div style={{ flex: 1 }}>
              <SelectGroup 
                label="Answer Type" 
                value={newQuestionType} 
                onChange={setNewQuestionType} 
                options={["yes_no", "short_answer"]} 
                S={S} 
              />
            </div>
            <button type="button" style={{...S.btnPrimary, height: "42px", marginBottom: "2px"}} onClick={handleAddReviewQuestion}>
              + Add
            </button>
          </div>

          {reviewQuestions.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
              {reviewQuestions.map((q, idx) => (
                <div key={q.id} style={{ padding: 12, borderRadius: 8, background: T.surfaceStrong, border: `1px solid ${T.border}`, color: T.text, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <span style={{ fontWeight: "800", marginRight: 10, color: T.textMuted }}>Q{idx + 1}:</span>
                    <span style={{ fontWeight: "500" }}>{q.text}</span>
                    <span style={{ fontSize: 11, color: T.textMuted, marginLeft: 12, background: T.surface, border: `1px solid ${T.border}`, padding: "3px 8px", borderRadius: 12, textTransform: "uppercase", fontWeight: "700" }}>
                      {q.type === 'yes_no' ? 'Yes / No' : 'Short Answer'}
                    </span>
                  </div>
                  <button type="button" style={{...S.btn, padding: "4px 8px", fontSize: 12}} onClick={() => handleRemoveReviewQuestion(q.id)}>Remove</button>
                </div>
              ))}
            </div>
          ) : (
              <div style={{ ...S.muted, padding: 15, background: T.surface, borderRadius: 10, border: `1px dashed ${T.border}`, marginBottom: 20 }}>
                No custom questions added yet.
              </div>
          )}

          <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 15 }}>
            <div style={S.muted}>
              Share Link: <b style={{color: T.text}}>https://yourdomain.com/feedback/{user?.id || 'provider'}</b>
            </div>
            <button type="button" style={S.btnPrimary} onClick={handleSaveReviewForm}>Save Form Template</button>
          </div>
        </div>
      </>
    );
  }

  if (activeTab === "Advice (AI)") return <AdviceList S={S} advice={advice} />;
  if (activeTab === "Action Plans") return <AdviceList S={S} advice={actionPlans} title="Action Plans" />;

  if (activeTab === "Analytics") {
    return (
      <div style={S.card}>
        <CardTitle icon={BarChart3} label="Analytics" S={S} />
        <div style={{ marginTop: 12, ...S.grid3 }}>
          <StatCard S={S} icon={BarChart3} title="Occupancy Hint" value={`${analytics.occupancyHint}%`} />
          <StatCard S={S} icon={Star} title="Avg rating" value={analytics.avgRating} />
          <StatCard S={S} icon={Home} title="Top Listing" value={analytics.topListing} />
        </div>
      </div>
    );
  }

  return null;
}

const CalendarGrid = ({ bookings, currentYear, currentMonth, onNextMonth, onPrevMonth, S }) => {
  const currentMonthLabel = YEAR_MONTH_LABELS[currentMonth] || "Month";
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay(); 

  const cells = [];
  
  for (let i = 0; i < firstDay; i++) {
    cells.push(<div key={`empty-${currentYear}-${currentMonth}-${i}`} style={{ background: 'transparent' }}></div>);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayBookings = bookings.filter(b => dateStr >= b.check_in && dateStr < b.check_out);
    const hasBooking = dayBookings.length > 0;

    cells.push(
      <div key={dateStr} style={{
        minHeight: 100, 
        border: hasBooking ? `1px solid ${T.accent}` : `1px solid ${T.border}`, 
        borderRadius: 8, 
        padding: 8,
        background: hasBooking ? T.accentSoft : T.surfaceStrong, 
        display: "flex", 
        flexDirection: "column", 
        gap: 4,
        position: 'relative'
      }}>
        <div style={{ 
          fontSize: 12, 
          fontWeight: 700, 
          color: hasBooking ? T.accent : T.textMuted,
          marginBottom: 4
        }}>
          {day}
        </div>

        {dayBookings.map((b, idx) => (
          <div key={`${b.id}-${idx}`} style={{
            fontSize: 10, 
            background: b.status === 'Confirmed' ? T.surface : T.accentSoft, 
            color: b.status === 'Confirmed' ? T.text : T.accent,
            border: b.status === 'Confirmed' ? `1px solid ${T.border}` : `1px solid ${T.accent}`,
            padding: '2px 6px', 
            borderRadius: 4, 
            fontWeight: 700,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            boxShadow: T.shadow
          }} title={`${b.guest} (${b.status})`}>
            {b.guest}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ marginTop: 15 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 15, flexWrap: "wrap" }}>
        <button type="button" onClick={onPrevMonth} style={{...S.btn, padding: "6px 12px"}}>{"<"} Prev Month</button>
        <div style={{ fontWeight: "800", fontSize: 16, color: T.text, textAlign: "center" }}>
          {currentMonthLabel} {currentYear}
        </div>
        <button type="button" onClick={onNextMonth} style={{...S.btn, padding: "6px 12px"}}>Next Month {">"}</button>
      </div>

      <div style={{ 
        display: "grid", 
        gridTemplateColumns: "repeat(7, 1fr)", 
        textAlign: "center", 
        fontSize: 11, 
        fontWeight: "800", 
        color: T.textMuted, 
        marginBottom: 10, 
        textTransform: 'uppercase',
        gap: 6 
      }}>
        <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {cells}
      </div>
    </div>
  );
};

const YEAR_MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const YEAR_WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const YearCalendarGrid = ({ bookings, currentYear, onNextYear, onPrevYear, S }) => {
  return (
    <div style={{ marginTop: 15 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 18,
          flexWrap: "wrap",
        }}
      >
        <button type="button" onClick={onPrevYear} style={{ ...S.btn, padding: "6px 12px" }}>
          {"<"} Prev Year
        </button>
        <div style={{ fontWeight: 800, fontSize: 18, color: T.text, textAlign: "center" }}>
          {currentYear} Calendar
        </div>
        <button type="button" onClick={onNextYear} style={{ ...S.btn, padding: "6px 12px" }}>
          Next Year {">"}
        </button>
      </div>

      <div style={{ ...S.muted, marginBottom: 16 }}>
        Showing all 12 months for {currentYear}.
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 14,
        }}
      >
        {YEAR_MONTH_LABELS.map((monthLabel, monthIndex) => (
          <YearMonthCalendar
            key={`${currentYear}-${monthLabel}`}
            bookings={bookings}
            monthIndex={monthIndex}
            monthLabel={monthLabel}
            year={currentYear}
          />
        ))}
      </div>
    </div>
  );
};

const YearMonthCalendar = ({ bookings, monthIndex, monthLabel, year }) => {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const cells = [];

  for (let i = 0; i < firstDay; i += 1) {
    cells.push(<div key={`empty-${monthLabel}-${i}`} style={{ minHeight: 58 }} />);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayBookings = bookings.filter((b) => dateStr >= b.check_in && dateStr < b.check_out);
    const hasBooking = dayBookings.length > 0;
    const visibleBookings = dayBookings.slice(0, 2);
    const hiddenCount = Math.max(0, dayBookings.length - visibleBookings.length);

    cells.push(
      <div
        key={dateStr}
        style={{
          minHeight: 58,
          border: hasBooking ? `1px solid ${T.accent}` : `1px solid ${T.border}`,
          borderRadius: 8,
          padding: 6,
          background: hasBooking ? T.accentSoft : T.surfaceStrong,
          display: "flex",
          flexDirection: "column",
          gap: 4,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            color: hasBooking ? T.accent : T.textMuted,
            lineHeight: 1,
          }}
        >
          {day}
        </div>

        {visibleBookings.map((booking, idx) => (
          <div
            key={`${booking.id || booking.guest}-${idx}`}
            style={{
              fontSize: 9,
              background: booking.status === "Confirmed" ? T.surface : T.accentSoft,
              color: booking.status === "Confirmed" ? T.text : T.accent,
              border: booking.status === "Confirmed" ? `1px solid ${T.border}` : `1px solid ${T.accent}`,
              padding: "2px 4px",
              borderRadius: 999,
              fontWeight: 700,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={`${booking.guest} (${booking.status})`}
          >
            {booking.guest}
          </div>
        ))}

        {hiddenCount > 0 ? (
          <div style={{ fontSize: 9, color: T.textMuted, fontWeight: 700 }}>
            +{hiddenCount} more
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      style={{
        border: `1px solid ${T.border}`,
        borderRadius: 14,
        background: T.surface,
        padding: 12,
        boxShadow: T.shadow,
      }}
    >
      <div style={{ fontWeight: 900, fontSize: 15, color: T.text, marginBottom: 10 }}>
        {monthLabel}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          textAlign: "center",
          fontSize: 10,
          fontWeight: 800,
          color: T.textMuted,
          marginBottom: 8,
          textTransform: "uppercase",
          gap: 4,
        }}
      >
        {YEAR_WEEKDAY_LABELS.map((weekday) => (
          <div key={`${monthLabel}-${weekday}`}>{weekday}</div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {cells}
      </div>
    </div>
  );
};

const CardTitle = ({ icon: Icon, label, S, large = false }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: large ? 25 : 10, paddingBottom: large ? 15 : 0, borderBottom: large ? `1px solid ${T.border}` : "none" }}>
    <div style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${T.border}`, background: T.accentSoft, color: T.accent, display: "grid", placeItems: "center", flexShrink: 0 }}>
      <Icon size={16} />
    </div>
    <h2 style={{ ...S.h2, fontSize: large ? 18 : S.h2.fontSize, margin: 0 }}>{label}</h2>
  </div>
);

const SectionHeader = ({ title, icon: Icon, S }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, color: T.text, fontWeight: "800", fontSize: 13, textTransform: "uppercase", letterSpacing: "0.5px", marginTop: 35, marginBottom: 20, borderBottom: `1px solid ${T.border}`, paddingBottom: 8 }}>
    {Icon ? <Icon size={15} color={T.accent} /> : null}
    <span>{title}</span>
  </div>
);

const InputGroup = ({ label, value, onChange, placeholder, type="text", S }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <div style={S.muted}>{label}</div>
    <input 
      style={S.input} 
      type={type} 
      value={value} 
      onChange={(e) => onChange(e.target.value)} 
      placeholder={placeholder} 
    />
  </div>
);

const SelectGroup = ({ label, value, onChange, options, disabled = false, S }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <div style={S.muted}>{label}</div>
    <select 
      value={value} 
      onChange={(e) => onChange(e.target.value)} 
      disabled={disabled}
      style={{ ...S.select, width: "100%", opacity: disabled ? 0.7 : 1, cursor: disabled ? "not-allowed" : "pointer" }}
    >
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  </div>
);

const Checkbox = ({ label, checked, onChange }) => (
  <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 14, fontWeight: 600, color: T.text, padding: "6px 0" }}>
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

const Table = ({ S, columns, rows }) => (
  <table style={S.table}><thead><tr>{columns.map(c => <th key={c} style={S.th}>{c}</th>)}</tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan={columns.length} style={{...S.td, textAlign:'center'}}>No Data</td></tr> : rows.map((r, i) => <tr key={r.id || i}>{columns.map(c => <td key={c} style={S.td}>{r[c] || "—"}</td>)}</tr>)}</tbody></table>
);
const getTableColumnKeys = (column) => {
  const raw = String(column || "").trim();
  if (!raw) return [];

  const lower = raw.toLowerCase();
  const snake = lower.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const camel = snake.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
  const compact = lower.replace(/[^a-z0-9]+/g, "");

  return Array.from(new Set([raw, lower, snake, camel, compact].filter(Boolean)));
};

const getTableCellValue = (row, column) => {
  if (!row || typeof row !== "object") return undefined;

  for (const key of getTableColumnKeys(column)) {
    if (Object.prototype.hasOwnProperty.call(row, key)) return row[key];
  }

  return undefined;
};

const renderTableCellValue = (value) => {
  if (value === null || value === undefined || value === "") return "â€”";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "â€”";
  return value;
};

const formatSmartTableCellValue = (value) => {
  if (value === null || value === undefined || value === "") return "N/A";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "N/A";
  return value;
};

const SmartTable = ({ S, columns, rows }) => (
  <table style={S.table}>
    <thead>
      <tr>{columns.map((c) => <th key={c} style={S.th}>{c}</th>)}</tr>
    </thead>
    <tbody>
      {rows.length === 0 ? (
        <tr>
          <td colSpan={columns.length} style={{ ...S.td, textAlign: "center" }}>
            No Data
          </td>
        </tr>
      ) : (
        rows.map((r, i) => (
          <tr key={r.id || i}>
            {columns.map((c) => (
              <td key={c} style={S.td}>
                {renderTableCellValue(formatSmartTableCellValue(getTableCellValue(r, c)))}
              </td>
            ))}
          </tr>
        ))
      )}
    </tbody>
  </table>
);
const StatCard = ({ S, icon: Icon, title, value }) => <div style={S.card}><div style={{ display: "flex", alignItems: "center", gap: 8 }}><div style={{ width: 28, height: 28, borderRadius: 10, border: `1px solid ${T.border}`, background: T.accentSoft, color: T.accent, display: "grid", placeItems: "center" }}>{Icon ? <Icon size={14} /> : null}</div><div style={S.muted}>{title}</div></div><div style={{ fontSize: 20, fontWeight: 1000, marginTop: 10 }}>{value}</div></div>;
const AdviceList = ({ S, advice, title="AI Advice" }) => <div style={S.card}><CardTitle icon={Sparkles} label={title} S={S} />{advice.length===0 && <div style={S.muted}>No Data</div>}{advice.map(a=><div key={a.id} style={{border:`1px solid ${T.border}`, background: T.surfaceStrong, color: T.text, padding:10, marginBottom:10, borderRadius:8}}><b>{a.title}</b><p style={{margin:0}}>{a.text}</p></div>)}</div>;