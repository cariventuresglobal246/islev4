import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { entitySupabase } from "./lib/entitySupabaseClient";
import isleImage from "./brandAssets";
import { clearEntitySession, setEntitySession } from "./entitySession";
import { clearUserBrowserAuthSession } from "./authIsolation";
import {
  ACCOMMODATION_TYPES,
  ACTIVITY_CATEGORIES,
  ENTITY_TYPES,
  GOVERNMENT_AREAS,
  getEntityTypeLabel,
} from "./entityAuthConfig";
import {
  canPersistAuthUserId,
  findEntityProfileByEmail,
  normalizeBusinessEmail,
  normalizeEntityIdentity,
  saveEntityProfileForAuthUser,
} from "./entityProfileAuth";

const T = {
  bg: "var(--theme-bg, #07111f)",
  surface: "var(--theme-surface, rgba(15, 23, 42, 0.9))",
  surfaceStrong: "var(--theme-surface-strong, rgba(30, 41, 59, 0.95))",
  text: "var(--theme-text, #f8fafc)",
  textMuted: "var(--theme-text-muted, #94a3b8)",
  border: "var(--theme-border, rgba(148, 163, 184, 0.22))",
  accent: "var(--theme-accent, #38bdf8)",
  accentSoft: "var(--theme-accent-soft, rgba(56, 189, 248, 0.16))",
  shadow: "var(--theme-shadow, 0 22px 50px rgba(2, 6, 23, 0.35))",
};

const initialState = {
  companyName: "",
  email: "",
  password: "",
  confirmPassword: "",
  entityType: "accommodation",
  contactName: "",
  phone: "",
  website: "",
  registrationNumber: "",
  address: "",
  accommodationType: "Hotel",
  unitCount: "",
  operatingArea: "",
  activityCategory: "Tours",
  activityCapacity: "",
  governmentArea: "Tourism Development",
  officeLocation: "",
};

function buildEntitySignupUsername(companyName, email) {
  const base = String(companyName || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 18);
  const emailPart = String(email || "")
    .trim()
    .toLowerCase()
    .split("@")[0]
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 8);
  const suffix = Math.random().toString(36).slice(2, 6);

  return [base || "entity", emailPart, suffix].filter(Boolean).join("_");
}

export default function EntitiesSignUp() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState(initialState);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const shellStyle = useMemo(
    () => ({
      minHeight: "100dvh",
      width: "100%",
      background: `linear-gradient(180deg, ${T.accentSoft}, transparent 26%), ${T.bg}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "28px 20px",
      color: T.text,
      fontFamily: "var(--theme-font-body, Inter, system-ui, sans-serif)",
    }),
    []
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      await clearUserBrowserAuthSession();

      const businessEmail = normalizeBusinessEmail(formData.email);
      const signupUsername = buildEntitySignupUsername(formData.companyName, businessEmail);
      const { profile: existingEntity, supportsAuthUserId } = await findEntityProfileByEmail(businessEmail);

      const { data: existingAppProfile, error: existingAppProfileError } = await entitySupabase
        .from("profiles")
        .select("id")
        .eq("email", businessEmail)
        .maybeSingle();

      if (existingAppProfileError) throw existingAppProfileError;
      if (existingAppProfile) {
        throw new Error("This email is already registered. Please log in instead.");
      }

      if (existingEntity?.auth_user_id) {
        throw new Error("An entity account with this email already exists.");
      }

      const { data: authData, error: authError } = await entitySupabase.auth.signUp({
        email: businessEmail,
        password: formData.password,
        options: {
          data: {
            username: signupUsername,
            account_type: "entity",
            entity_type: formData.entityType,
            accommodation_type: formData.entityType === "accommodation" ? formData.accommodationType : null,
            company_name: formData.companyName.trim(),
            contact_name: formData.contactName.trim(),
            display_name: formData.companyName.trim(),
            isFirstTimeUser: false,
          },
          redirectTo: `${window.location.origin}/entities-login`,
        },
      });

      if (authError) throw authError;
      if (!authData?.user) throw new Error("Entity signup failed. No auth user was returned.");
      if (!canPersistAuthUserId(authData.user)) {
        throw new Error("This email is already registered. Please log in instead.");
      }

      const profilePayload = {
        company_name: formData.companyName.trim(),
        business_email: businessEmail,
        entity_type: formData.entityType,
        contact_name: formData.contactName.trim(),
        phone: formData.phone.trim(),
        website: formData.website.trim() || null,
        registration_number: formData.registrationNumber.trim() || null,
        address: formData.address.trim(),
        accommodation_type: formData.entityType === "accommodation" ? formData.accommodationType : null,
        unit_count: formData.entityType === "accommodation" && formData.unitCount ? Number(formData.unitCount) : null,
        operating_area: formData.entityType !== "government" ? formData.operatingArea.trim() || null : null,
        activity_category: formData.entityType === "activities" ? formData.activityCategory : null,
        activity_capacity: formData.entityType === "activities" ? formData.activityCapacity.trim() || null : null,
        government_area: formData.entityType === "government" ? formData.governmentArea : null,
        office_location: formData.entityType === "government" ? formData.officeLocation.trim() : null,
      };

      const savedEntity = await saveEntityProfileForAuthUser({
        authUser: authData.user,
        values: profilePayload,
        existingProfile: existingEntity,
        supportsAuthUserId,
      });

      const entityIdentity = normalizeEntityIdentity(savedEntity, authData.user);

      if (authData.session?.access_token) {
        setEntitySession(entityIdentity);
        setSuccess(`Entity account created for ${getEntityTypeLabel(formData.entityType)}.`);
        setTimeout(() => navigate("/entities", { replace: true }), 1400);
      } else {
        clearEntitySession();
        setSuccess("Entity account created. Please confirm your email, then sign in to the entity portal.");
        setTimeout(() => navigate("/entities-login", { replace: true }), 1800);
      }
    } catch (err) {
      console.error("Entity sign up failed:", err);
      setError(err.message || "Unable to create entity account.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={shellStyle}>
      <div style={styles.card}>
        <div style={styles.brandBlock}>
          <img src={isleImage} alt="Isle" style={styles.logo} />
          <div>
            <div style={styles.eyebrow}>Entities Portal</div>
            <h1 style={styles.title}>Entity Sign Up</h1>
            <p style={styles.subtitle}>
              Register a company or public body account with the details needed for your entity type.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.section}>
            <div style={styles.sectionTitle}>Company Account</div>
            <div style={styles.gridTwo}>
              <Field label="Company Name" name="companyName" value={formData.companyName} onChange={handleChange} required />
              <Field label="Business Email" name="email" type="email" value={formData.email} onChange={handleChange} required />
              <Field label="Password" name="password" type="password" value={formData.password} onChange={handleChange} required />
              <Field label="Confirm Password" name="confirmPassword" type="password" value={formData.confirmPassword} onChange={handleChange} required />
            </div>
          </div>

          <div style={styles.section}>
            <div style={styles.sectionTitle}>Entity Type</div>
            <div style={styles.gridTwo}>
              <SelectField
                label="Entity Type"
                name="entityType"
                value={formData.entityType}
                onChange={handleChange}
                options={ENTITY_TYPES.map((type) => ({ value: type.value, label: type.label }))}
              />
              <Field label="Registration Number" name="registrationNumber" value={formData.registrationNumber} onChange={handleChange} />
            </div>
            <div style={styles.helpText}>
              {ENTITY_TYPES.find((type) => type.value === formData.entityType)?.description}
            </div>
          </div>

          <div style={styles.section}>
            <div style={styles.sectionTitle}>Primary Contact</div>
            <div style={styles.gridTwo}>
              <Field label="Contact Name" name="contactName" value={formData.contactName} onChange={handleChange} required />
              <Field label="Phone Number" name="phone" value={formData.phone} onChange={handleChange} required />
              <Field label="Website" name="website" value={formData.website} onChange={handleChange} placeholder="https://example.com" />
              <Field label="Address" name="address" value={formData.address} onChange={handleChange} required />
            </div>
          </div>

          {formData.entityType === "accommodation" ? (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Accommodation Details</div>
              <div style={styles.gridTwo}>
                <SelectField
                  label="Hotel or Realtor"
                  name="accommodationType"
                  value={formData.accommodationType}
                  onChange={handleChange}
                  options={ACCOMMODATION_TYPES.map((item) => ({ value: item, label: item }))}
                />
                <Field
                  label={formData.accommodationType === "Hotel" ? "Rooms / Units" : "Listings Managed"}
                  name="unitCount"
                  value={formData.unitCount}
                  onChange={handleChange}
                />
                <Field label="Operating Area" name="operatingArea" value={formData.operatingArea} onChange={handleChange} placeholder="Parish, district, or island coverage" required />
              </div>
              <div style={styles.helpText}>
                {formData.accommodationType === "Hotel"
                  ? "Hotels publish rooms for guest stays."
                  : "Realtors can manage short-term stays, property-for-sale listings, and land-for-sale listings."}
              </div>
            </div>
          ) : null}

          {formData.entityType === "activities" ? (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Activity Provider Details</div>
              <div style={styles.gridTwo}>
                <SelectField
                  label="Activity Category"
                  name="activityCategory"
                  value={formData.activityCategory}
                  onChange={handleChange}
                  options={ACTIVITY_CATEGORIES.map((item) => ({ value: item, label: item }))}
                />
                <Field label="Operating Area" name="operatingArea" value={formData.operatingArea} onChange={handleChange} required />
                <Field label="Typical Capacity" name="activityCapacity" value={formData.activityCapacity} onChange={handleChange} />
              </div>
            </div>
          ) : null}

          {formData.entityType === "government" ? (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Government Body Details</div>
              <div style={styles.gridTwo}>
                <SelectField
                  label="Government Area"
                  name="governmentArea"
                  value={formData.governmentArea}
                  onChange={handleChange}
                  options={GOVERNMENT_AREAS.map((item) => ({ value: item, label: item }))}
                />
                <Field label="Office Location" name="officeLocation" value={formData.officeLocation} onChange={handleChange} required />
              </div>
            </div>
          ) : null}

          {error ? <div style={styles.error}>{error}</div> : null}
          {success ? <div style={styles.success}>{success}</div> : null}

          <button type="submit" style={styles.primaryButton} disabled={isLoading}>
            {isLoading ? "Creating Entity Account..." : "Create Entity Account"}
          </button>
        </form>

        <div style={styles.footer}>
          <span style={styles.footerText}>Already registered?</span>
          <Link to="/entities-login" style={styles.link}>
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

function Field({ label, name, type = "text", value, onChange, required = false, placeholder = "" }) {
  return (
    <label style={styles.fieldWrap}>
      <span style={styles.label}>{label}</span>
      <input
        style={styles.input}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
      />
    </label>
  );
}

function SelectField({ label, name, value, onChange, options }) {
  return (
    <label style={styles.fieldWrap}>
      <span style={styles.label}>{label}</span>
      <select style={styles.input} name={name} value={value} onChange={onChange}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const styles = {
  card: {
    width: "min(100%, 920px)",
    borderRadius: 28,
    border: `1px solid ${T.border}`,
    background: T.surface,
    boxShadow: T.shadow,
    padding: "32px",
    backdropFilter: "blur(16px)",
  },
  brandBlock: {
    display: "grid",
    gridTemplateColumns: "88px 1fr",
    gap: "20px",
    alignItems: "center",
    marginBottom: "28px",
  },
  logo: {
    width: 88,
    height: 88,
    objectFit: "contain",
    borderRadius: 20,
    background: T.surfaceStrong,
    padding: 10,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    color: T.accent,
    marginBottom: 6,
  },
  title: {
    margin: 0,
    fontSize: "clamp(2rem, 4vw, 2.8rem)",
    lineHeight: 1,
  },
  subtitle: {
    margin: "10px 0 0",
    color: T.textMuted,
    lineHeight: 1.6,
    maxWidth: 620,
  },
  form: {
    display: "grid",
    gap: 18,
  },
  section: {
    border: `1px solid ${T.border}`,
    borderRadius: 20,
    padding: 18,
    background: T.surfaceStrong,
    display: "grid",
    gap: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 800,
    color: T.text,
  },
  gridTwo: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 14,
  },
  fieldWrap: {
    display: "grid",
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: 700,
    color: T.text,
  },
  input: {
    width: "100%",
    borderRadius: 16,
    border: `1px solid ${T.border}`,
    background: T.surface,
    color: T.text,
    padding: "14px 16px",
    fontSize: 15,
    outline: "none",
  },
  helpText: {
    color: T.textMuted,
    lineHeight: 1.5,
    fontSize: 14,
  },
  primaryButton: {
    border: `1px solid ${T.accent}`,
    background: T.accent,
    color: "#06131f",
    borderRadius: 16,
    padding: "15px 18px",
    fontSize: 15,
    fontWeight: 800,
    cursor: "pointer",
  },
  error: {
    borderRadius: 14,
    border: "1px solid rgba(248, 113, 113, 0.35)",
    background: "rgba(127, 29, 29, 0.18)",
    color: "#fecaca",
    padding: "12px 14px",
    fontSize: 14,
  },
  success: {
    borderRadius: 14,
    border: "1px solid rgba(74, 222, 128, 0.3)",
    background: "rgba(20, 83, 45, 0.18)",
    color: "#bbf7d0",
    padding: "12px 14px",
    fontSize: 14,
  },
  footer: {
    display: "flex",
    gap: 8,
    justifyContent: "center",
    flexWrap: "wrap",
    marginTop: 18,
  },
  footerText: {
    color: T.textMuted,
  },
  link: {
    color: T.accent,
    textDecoration: "none",
    fontWeight: 700,
  },
};
