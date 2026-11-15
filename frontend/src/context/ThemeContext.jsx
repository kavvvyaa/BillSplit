import React, { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("billsplit_theme") || "light";
  });

  const [currency, setCurrency] = useState(() => {
    return localStorage.getItem("billsplit_currency") || "INR";
  });

  const currencySymbols = {
    INR: "₹",
    USD: "$",
    EUR: "€",
    GBP: "£",
    CAD: "C$",
    AUD: "A$",
  };

  // Base currency in database is INR (₹)
  // Conversion rates from 1 INR to target currency
  const exchangeRates = {
    INR: 1,
    USD: 1 / 86.5,  // $1 ≈ ₹86.50 (₹400 ≈ $4.62)
    EUR: 1 / 93.0,  // €1 ≈ ₹93.00 (₹400 ≈ €4.30)
    GBP: 1 / 109.0, // £1 ≈ ₹109.00 (₹400 ≈ £3.67)
    CAD: 1 / 63.0,  // C$1 ≈ ₹63.00 (₹400 ≈ C$6.35)
    AUD: 1 / 56.5,  // A$1 ≈ ₹56.50 (₹400 ≈ A$7.08)
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("billsplit_theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("billsplit_currency", currency);
  }, [currency]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  // Convert base INR amount to active currency value
  const convertAmount = (amountInINR) => {
    const rate = exchangeRates[currency] || 1;
    return Number(amountInINR || 0) * rate;
  };

  // Format currency with symbol and converted value
  const formatCurrency = (amountInINR) => {
    const symbol = currencySymbols[currency] || "₹";
    const converted = convertAmount(amountInINR);
    const locale = currency === "INR" ? "en-IN" : "en-US";
    return `${symbol}${converted.toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        currency,
        setCurrency,
        currencySymbol: currencySymbols[currency] || "₹",
        convertAmount,
        formatCurrency,
        exchangeRates,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
