import { useState } from "react";
import "./Auth.css";

const ACCOUNTS_KEY = "zomatoCloneLocalAccounts_v1";
const SESSION_KEY = "zomatoCloneLocalSession_v1";

function readLocalAccounts() {
  try {
    const value = JSON.parse(window.localStorage.getItem(ACCOUNTS_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

async function hashPassword(password, salt) {
  if (!window.crypto?.subtle) {
    throw new Error("Password verification needs a modern browser and localhost/HTTPS.");
  }
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await window.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

export default function Login({
  onClose,
  onSwitchToSignup,
  onLoginSuccess,
  phone,
  setPhone,
  loginMethod,
  setLoginMethod,
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
}) {
  const [localPhone, setLocalPhone] = useState("");
  const [localMethod, setLocalMethod] = useState("phone");
  const [localEmail, setLocalEmail] = useState("");
  const [localPassword, setLocalPassword] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const method = typeof loginMethod === "string" ? loginMethod : localMethod;
  const updateMethod = typeof setLoginMethod === "function" ? setLoginMethod : setLocalMethod;
  const phoneValue = typeof phone === "string" ? phone : localPhone;
  const updatePhone = typeof setPhone === "function" ? setPhone : setLocalPhone;
  const emailValue = typeof loginEmail === "string" ? loginEmail : localEmail;
  const updateEmail = typeof setLoginEmail === "function" ? setLoginEmail : setLocalEmail;
  const passwordValue = typeof loginPassword === "string" ? loginPassword : localPassword;
  const updatePassword = typeof setLoginPassword === "function" ? setLoginPassword : setLocalPassword;

  const switchMethod = (next) => {
    updateMethod(next);
    setMessage("");
  };

  const handlePhoneSubmit = (event) => {
    event.preventDefault();
    setMessageType("error");
    setMessage("Phone OTP is not connected in this frontend-only project. Please use Continue with Email to sign in with a locally created account.");
  };

  const handleEmailSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setMessage("");

    try {
      const normalizedEmail = emailValue.trim().toLowerCase();
      const account = readLocalAccounts().find(
        (item) => String(item.email || "").trim().toLowerCase() === normalizedEmail
      );

      if (!account) {
        setMessageType("error");
        setMessage("No account was found for this email in this browser. Please create an account first.");
        return;
      }

      const submittedHash = await hashPassword(passwordValue, account.passwordSalt);
      if (submittedHash !== account.passwordHash) {
        setMessageType("error");
        setMessage("Incorrect password. Please try again.");
        return;
      }

      const session = {
        name: account.name,
        email: account.email,
        signedInAt: new Date().toISOString(),
      };
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      setMessageType("success");
      setMessage(`Login successful. Welcome back, ${account.name}!`);
      onLoginSuccess?.(account.name, account.email);
      window.setTimeout(() => onClose?.(), 500);
    } catch (error) {
      setMessageType("error");
      setMessage(error?.message || "Login failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="zom-auth-overlay" onClick={onClose}>
      <section
        className={`zom-auth-card zom-auth-card-login ${method === "email" ? "zom-auth-card-login-email" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="zom-login-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="zom-auth-header">
          <h2 className="zom-auth-title" id="zom-login-title">Login</h2>
          <button className="zom-auth-close" type="button" onClick={onClose} aria-label="Close login">×</button>
        </header>

        {method === "phone" ? (
          <>
            <form className="zom-auth-form" onSubmit={handlePhoneSubmit}>
              <div className="zom-phone-input">
                <label className="zom-phone-country">
                  <span className="zom-country-flag" aria-hidden="true">🇮🇳</span>
                  <select aria-label="Country calling code" defaultValue="+91">
                    <option value="+91">+91</option>
                    <option value="+1">+1</option>
                    <option value="+44">+44</option>
                    <option value="+61">+61</option>
                    <option value="+971">+971</option>
                  </select>
                </label>
                <span className="zom-phone-separator" aria-hidden="true" />
                <input
                  className="zom-phone-number"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  aria-label="Phone number"
                  placeholder="Phone"
                  value={phoneValue}
                  onChange={(event) => { updatePhone(event.target.value); setMessage(""); }}
                  pattern="[0-9 ()-]{7,15}"
                  title="Enter a phone number using 7 to 15 digits."
                  required
                />
              </div>
              <button className="zom-otp-button" type="submit">Send One Time Password</button>
            </form>
            <div className="zom-auth-divider" aria-label="or">
              <span /><span className="zom-divider-word">or</span><span />
            </div>
            <button className="zom-email-button" type="button" onClick={() => switchMethod("email")}>
              <span className="zom-email-icon" aria-hidden="true">✉</span>
              Continue with Email
            </button>
          </>
        ) : (
          <>
            <p className="zom-auth-subtitle">Log in with an account created in this Zomato clone.</p>
            <form className="zom-auth-form zom-email-login-form" onSubmit={handleEmailSubmit}>
              <input
                type="email"
                placeholder="Email"
                aria-label="Email address"
                autoComplete="email"
                value={emailValue}
                onChange={(event) => { updateEmail(event.target.value); setMessage(""); }}
                required
              />
              <input
                type="password"
                placeholder="Password"
                aria-label="Password"
                autoComplete="current-password"
                value={passwordValue}
                onChange={(event) => { updatePassword(event.target.value); setMessage(""); }}
                required
              />
              <button className="zom-otp-button" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Checking..." : "Login"}
              </button>
            </form>
            <button className="zom-switch-method" type="button" onClick={() => switchMethod("phone")}>
              Use phone number instead
            </button>
          </>
        )}

        {message && (
          <p
            className="zom-auth-message"
            role="status"
            style={messageType === "success" ? { background: "#eaf7ee", color: "#216e39" } : undefined}
          >
            {message}
          </p>
        )}

        <footer className="zom-auth-footer">
          <p>New to Zomato? <button type="button" className="zom-auth-link" onClick={onSwitchToSignup}>Create account</button></p>
        </footer>
      </section>
    </div>
  );
}
