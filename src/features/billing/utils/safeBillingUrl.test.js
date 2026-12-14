import { describe, expect, it } from "vitest"
import {
  BILLING_SANDBOX_GATEWAY_HOSTS,
  getSafeBillingRedirectUrl,
  getSafeBillingReturnUrl,
  getSafeGatewayCheckoutUrl,
  getSafeProviderCheckoutUrl,
  isSafeHttpsUrl,
} from "./safeBillingUrl"

const PRODUCTION = { environment: "production" }
const DEVELOPMENT = { environment: "development", allowDevLocalhost: true }

function expectRejected(rawUrl, options = PRODUCTION) {
  expect(getSafeBillingRedirectUrl(rawUrl, options)).toBeNull()
  expect(isSafeHttpsUrl(rawUrl, options)).toBe(false)
}

function expectAccepted(rawUrl, options = PRODUCTION) {
  const safeUrl = getSafeBillingRedirectUrl(rawUrl, options)
  expect(safeUrl).not.toBeNull()
  expect(isSafeHttpsUrl(rawUrl, options)).toBe(true)
  return safeUrl
}

describe("getSafeBillingRedirectUrl / isSafeHttpsUrl (Ticket 17D)", () => {
  it("rejects script-capable and non-https schemes", () => {
    expectRejected("javascript:alert(1)")
    expectRejected(" JavaScript:alert(1) ")
    expectRejected("javascript://pay.payos.vn/%0Aalert(1)")
    expectRejected("data:text/html,<script>alert(1)</script>")
    expectRejected("vbscript:msgbox(1)")
    expectRejected("file:///etc/passwd")
  })

  it("rejects protocol-relative, backslash, relative and authority-less values", () => {
    expectRejected("//evil.com")
    expectRejected("//pay.payos.vn/checkout")
    expectRejected("/\\evil.com")
    expectRejected("https:/\\evil.com")
    expectRejected("https:pay.payos.vn/checkout")
    expectRejected("https:///pay.payos.vn/checkout")
    expectRejected("/billing/result")
    expectRejected("./billing/result")
    expectRejected("../billing/result")
  })

  it("rejects embedded credentials and every authority @ trick", () => {
    expectRejected("https://user:pass@pay.payos.vn/checkout")
    expectRejected("https://user@pay.payos.vn/checkout")
    expectRejected("https://user%3Apass@pay.payos.vn/checkout")
    expectRejected("https://:@pay.payos.vn/checkout")
    expectRejected("https://@pay.payos.vn/checkout")
    expectRejected("https://pay.payos.vn@evil.com/checkout")
  })

  it("rejects control characters before parsing", () => {
    expectRejected("https://pay.payos.vn/\u0000checkout")
    expectRejected("https://pay.payos.vn/\rcheckout")
    expectRejected("https://pay.payos.vn/\ncheckout")
    expectRejected("https://pay.payos.vn/\u001fcheckout")
    expectRejected("https://pay.payos.vn/\u007fcheckout")
  })

  it("rejects empty and non-string inputs", () => {
    expectRejected("")
    expectRejected("   ")
    expectRejected(null)
    expectRejected(undefined)
    expectRejected(42)
    expectRejected({ url: "https://pay.payos.vn" })
  })

  it("rejects bare domains without an explicit scheme", () => {
    expectRejected("pay.payos.vn/checkout")
    expectRejected("pay.payos.vn")
    expectRejected("catspeak.com.vn/billing/result")
  })

  it("rejects non-allowlisted hosts", () => {
    expectRejected("https://evil.com")
    expectRejected("https://evil.com/?next=https://pay.payos.vn")
    expectRejected("https://pay.payos.vn.evil.com/checkout")
    expectRejected("https://evil-pay.payos.vn/checkout")
    expectRejected("https://catspeak.com.vn.evil.com/billing/result")
    expectRejected("https://evil.com/https://pay.payos.vn")
  })

  it("rejects http: in production mode", () => {
    expectRejected("http://pay.payos.vn/checkout", PRODUCTION)
    expectRejected("http://catspeak.com.vn/billing/result", PRODUCTION)
  })

  it("rejects non-default https ports and non-standard localhost hosts", () => {
    expectRejected("https://pay.payos.vn:8443/checkout")
    expectRejected("https://catspeak.com.vn:8443/billing/result")
    expectRejected("http://localhost.evil.com/billing/result", DEVELOPMENT)
    expectRejected("http://127.0.0.1.evil.com/billing/result", DEVELOPMENT)
  })

  it("accepts allowlisted https gateway hosts", () => {
    expect(expectAccepted("https://pay.payos.vn/web/checkout?id=1")).toBe(
      "https://pay.payos.vn/web/checkout?id=1",
    )
    expect(expectAccepted("https://payment.momo.vn/pay")).toBe(
      "https://payment.momo.vn/pay",
    )
    expect(expectAccepted("https://www.paypal.com/checkoutnow?token=1")).toBe(
      "https://www.paypal.com/checkoutnow?token=1",
    )
    expect(expectAccepted("https://checkout.stripe.com/c/pay/abc")).toBe(
      "https://checkout.stripe.com/c/pay/abc",
    )
  })

  it("normalises host casing and default ports", () => {
    expect(
      expectAccepted("HTTPS://PAY.PAYOS.VN:443/web/checkout?Id=1"),
    ).toBe("https://pay.payos.vn/web/checkout?Id=1")
  })

  it("only allows sandbox gateway hosts when allowSandbox is enabled", () => {
    expectRejected("https://sandbox.paypal.com/checkoutnow", PRODUCTION)
    expectRejected("https://test-payment.momo.vn/pay", PRODUCTION)

    expect(
      expectAccepted("https://sandbox.paypal.com/checkoutnow", {
        environment: "production",
        allowSandbox: true,
      }),
    ).toBe("https://sandbox.paypal.com/checkoutnow")
    expect(
      expectAccepted("https://test-payment.momo.vn/pay", {
        environment: "production",
        allowSandbox: true,
      }),
    ).toBe("https://test-payment.momo.vn/pay")
  })

  it("accepts the configured CatSpeak return/cancel origins", () => {
    expect(
      expectAccepted("https://catspeak.com.vn/billing/result?orderCode=ABC"),
    ).toBe("https://catspeak.com.vn/billing/result?orderCode=ABC")
    expect(
      expectAccepted("https://www.catspeak.com.vn/billing/result"),
    ).toBe("https://www.catspeak.com.vn/billing/result")
  })

  it("guards against null options", () => {
    expect(getSafeBillingRedirectUrl("https://pay.payos.vn/x", null)).toBe(
      "https://pay.payos.vn/x",
    )
    expect(isSafeHttpsUrl("https://pay.payos.vn/x", null)).toBe(true)
    expect(getSafeGatewayCheckoutUrl("https://pay.payos.vn/x", null)).toBe(
      "https://pay.payos.vn/x",
    )
    expect(getSafeBillingReturnUrl("https://catspeak.com.vn/x", null)).toBe(
      "https://catspeak.com.vn/x",
    )
  })

  it("restricts host matching when allowedHosts is supplied", () => {
    const options = {
      environment: "production",
      allowedHosts: ["pay.example-gateway.vn"],
    }

    expect(
      expectAccepted("https://pay.example-gateway.vn/checkout", options),
    ).toBe("https://pay.example-gateway.vn/checkout")

    // Default gateway hosts are replaced, not unioned.
    expectRejected("https://pay.payos.vn/checkout", options)
    expectRejected("https://www.paypal.com/checkoutnow", options)
  })

  it("restricts origin matching when allowedOrigins is supplied", () => {
    const options = {
      environment: "production",
      allowedOrigins: ["https://staging.catspeak.com.vn"],
    }

    expect(
      expectAccepted("https://staging.catspeak.com.vn/billing/result", options),
    ).toBe("https://staging.catspeak.com.vn/billing/result")

    // Default trusted origins are replaced, not unioned.
    expectRejected("https://catspeak.com.vn/billing/result", options)
    expectRejected("https://www.catspeak.com.vn/billing/result", options)

    // The configured origin is never trusted without config.
    expectRejected("https://staging.catspeak.com.vn/billing/result")
  })

  it("allows http localhost only when Development and explicitly enabled", () => {
    expect(
      expectAccepted("http://localhost:5173/billing/result", DEVELOPMENT),
    ).toBe("http://localhost:5173/billing/result")
    expect(
      expectAccepted("http://127.0.0.1:3000/billing/result", DEVELOPMENT),
    ).toBe("http://127.0.0.1:3000/billing/result")

    expectRejected("http://localhost:5173/billing/result", {
      environment: "development",
    })
    expectRejected("http://localhost:5173/billing/result", {
      environment: "production",
      allowDevLocalhost: true,
    })
    expectRejected("http://localhost:5173/billing/result", {
      environment: "development",
      allowDevLocalhost: false,
    })
    expectRejected("http://evil.com/billing/result", DEVELOPMENT)
  })
})

describe("getSafeGatewayCheckoutUrl (Ticket 17D)", () => {
  it("accepts gateway hosts but never trusted return origins", () => {
    expect(getSafeGatewayCheckoutUrl("https://pay.payos.vn/web/checkout")).toBe(
      "https://pay.payos.vn/web/checkout",
    )
    expect(getSafeGatewayCheckoutUrl("https://payment.momo.vn/pay")).toBe(
      "https://payment.momo.vn/pay",
    )
    expect(
      getSafeGatewayCheckoutUrl("https://catspeak.com.vn/billing/result"),
    ).toBeNull()
    expect(getSafeGatewayCheckoutUrl("https://evil.com/checkout")).toBeNull()
  })

  it("honours allowSandbox and custom gateway hosts", () => {
    expect(
      getSafeGatewayCheckoutUrl("https://sandbox.paypal.com/checkoutnow"),
    ).toBeNull()
    expect(
      getSafeGatewayCheckoutUrl("https://sandbox.paypal.com/checkoutnow", {
        allowSandbox: true,
      }),
    ).toBe("https://sandbox.paypal.com/checkoutnow")

    expect(
      getSafeGatewayCheckoutUrl("https://pay.custom-gateway.vn/checkout", {
        allowedHosts: ["pay.custom-gateway.vn"],
      }),
    ).toBe("https://pay.custom-gateway.vn/checkout")
    // Custom hosts replace the defaults.
    expect(
      getSafeGatewayCheckoutUrl("https://pay.payos.vn/checkout", {
        allowedHosts: ["pay.custom-gateway.vn"],
      }),
    ).toBeNull()
  })

  it("applies the same hard rejections and never treats localhost as a gateway", () => {
    expect(getSafeGatewayCheckoutUrl("javascript:alert(1)")).toBeNull()
    expect(getSafeGatewayCheckoutUrl("//pay.payos.vn/checkout")).toBeNull()
    expect(
      getSafeGatewayCheckoutUrl("https://:@pay.payos.vn/checkout"),
    ).toBeNull()
    expect(getSafeGatewayCheckoutUrl("http://pay.payos.vn/checkout")).toBeNull()
    expect(getSafeGatewayCheckoutUrl("pay.payos.vn/checkout")).toBeNull()
    expect(
      getSafeGatewayCheckoutUrl(
        "http://localhost:5173/fake-gateway",
        DEVELOPMENT,
      ),
    ).toBeNull()
  })
})

describe("getSafeBillingReturnUrl (Ticket 17D)", () => {  it("accepts trusted CatSpeak origins only", () => {
    expect(
      getSafeBillingReturnUrl("https://catspeak.com.vn/billing/result?orderCode=1"),
    ).toBe("https://catspeak.com.vn/billing/result?orderCode=1")
    expect(
      getSafeBillingReturnUrl("https://www.catspeak.com.vn/billing/result"),
    ).toBe("https://www.catspeak.com.vn/billing/result")
    expect(
      getSafeBillingReturnUrl("https://pay.payos.vn/web/checkout"),
    ).toBeNull()
    expect(getSafeBillingReturnUrl("https://evil.com/billing/result")).toBeNull()
  })

  it("restricts origins when allowedOrigins is supplied", () => {
    const options = {
      environment: "production",
      allowedOrigins: ["https://staging.catspeak.com.vn"],
    }

    expect(
      getSafeBillingReturnUrl(
        "https://staging.catspeak.com.vn/billing/result",
        options,
      ),
    ).toBe("https://staging.catspeak.com.vn/billing/result")
    expect(
      getSafeBillingReturnUrl(
        "https://catspeak.com.vn/billing/result",
        options,
      ),
    ).toBeNull()
  })

  it("allows the Development localhost return URL and rejects it otherwise", () => {
    expect(
      getSafeBillingReturnUrl(
        "http://localhost:5173/billing/result",
        DEVELOPMENT,
      ),
    ).toBe("http://localhost:5173/billing/result")
    expect(
      getSafeBillingReturnUrl(
        "http://127.0.0.1:3000/billing/result",
        DEVELOPMENT,
      ),
    ).toBe("http://127.0.0.1:3000/billing/result")
    expect(
      getSafeBillingReturnUrl("http://localhost:5173/billing/result", {
        environment: "production",
        allowDevLocalhost: true,
      }),
    ).toBeNull()
  })
})

describe("getSafeProviderCheckoutUrl (Ticket #25)", () => {
  const SANDBOX = { environment: "production", allowSandbox: true }

  const expectProviderAccepted = (rawUrl, provider, options = PRODUCTION) => {
    const safeUrl = getSafeProviderCheckoutUrl(rawUrl, provider, options)
    expect(safeUrl, `${provider} ${rawUrl}`).not.toBeNull()
    return safeUrl
  }

  const expectProviderRejected = (rawUrl, provider, options = PRODUCTION) => {
    expect(
      getSafeProviderCheckoutUrl(rawUrl, provider, options),
      `${provider} ${rawUrl}`,
    ).toBeNull()
  }

  it("accepts only the matching production provider host", () => {
    expect(
      expectProviderAccepted("https://pay.payos.vn/web/checkout?id=1", "PayOS"),
    ).toBe("https://pay.payos.vn/web/checkout?id=1")
    expect(
      expectProviderAccepted("https://payment.momo.vn/pay", "MoMo"),
    ).toBe("https://payment.momo.vn/pay")
    expect(
      expectProviderAccepted(
        "https://www.paypal.com/checkoutnow?token=1",
        "PayPal",
      ),
    ).toBe("https://www.paypal.com/checkoutnow?token=1")
    expect(
      expectProviderAccepted("https://checkout.stripe.com/c/pay/abc", "Stripe"),
    ).toBe("https://checkout.stripe.com/c/pay/abc")
  })

  it("rejects a checkout URL created by a different provider", () => {
    const gatewayUrls = [
      ["https://pay.payos.vn/web/checkout", "PayOS"],
      ["https://payment.momo.vn/pay", "MoMo"],
      ["https://www.paypal.com/checkoutnow", "PayPal"],
      ["https://checkout.stripe.com/c/pay/abc", "Stripe"],
    ]

    for (const [rawUrl, owner] of gatewayUrls) {
      expectProviderAccepted(rawUrl, owner)
      for (const [, otherProvider] of gatewayUrls) {
        if (otherProvider === owner) continue
        expectProviderRejected(rawUrl, otherProvider)
      }
    }

    // Explicit cross-gateway cases from the ticket.
    expectProviderRejected(
      "https://www.paypal.com/checkoutnow?token=1",
      "MoMo",
    )
    expectProviderRejected("https://payment.momo.vn/pay", "PayPal")
    expectProviderRejected("https://pay.payos.vn/web/checkout", "PayPal")
  })

  it("only accepts each provider's sandbox hosts when allowSandbox is enabled", () => {
    const payosSandbox = [
      "https://sb.payos.vn/web/checkout",
      "https://sb.pay.payos.vn/web/checkout",
      "https://sandbox.payos.vn/web/checkout",
    ]
    for (const rawUrl of payosSandbox) {
      expectProviderRejected(rawUrl, "PayOS")
      expect(expectProviderAccepted(rawUrl, "PayOS", SANDBOX)).toBe(rawUrl)
      expectProviderRejected(rawUrl, "MoMo", SANDBOX)
    }

    expectProviderRejected("https://test-payment.momo.vn/pay", "MoMo")
    expect(
      expectProviderAccepted("https://test-payment.momo.vn/pay", "MoMo", SANDBOX),
    ).toBe("https://test-payment.momo.vn/pay")
    expectProviderRejected("https://test-payment.momo.vn/pay", "PayOS", SANDBOX)

    const paypalSandbox = [
      "https://www.sandbox.paypal.com/checkoutnow",
      "https://sandbox.paypal.com/checkoutnow",
    ]
    for (const rawUrl of paypalSandbox) {
      expectProviderRejected(rawUrl, "PayPal")
      expect(expectProviderAccepted(rawUrl, "PayPal", SANDBOX)).toBe(rawUrl)
      expectProviderRejected(rawUrl, "PayOS", SANDBOX)
    }
  })

  it("rejects evil, protocol-relative, backslash, userinfo and control-char URLs", () => {
    const hostileUrls = [
      "https://pay.payos.vn.evil.com/web/checkout",
      "https://evil-pay.payos.vn/web/checkout",
      "https://evil.com/?next=https://pay.payos.vn",
      "//pay.payos.vn/web/checkout",
      "/\\evil.com",
      "https:/\\pay.payos.vn/web/checkout",
      "https://user:pass@pay.payos.vn/web/checkout",
      "https://user@pay.payos.vn/web/checkout",
      "https://:@pay.payos.vn/web/checkout",
      "https://pay.payos.vn@evil.com/web/checkout",
      "https://pay.payos.vn/\u0000checkout",
      "https://pay.payos.vn/\rcheckout",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "pay.payos.vn/web/checkout",
      "http://pay.payos.vn/web/checkout",
      "https://pay.payos.vn:8443/web/checkout",
      "",
      "   ",
      null,
      undefined,
      42,
      { url: "https://pay.payos.vn" },
    ]

    for (const rawUrl of hostileUrls) {
      expectProviderRejected(rawUrl, "PayOS")
      expectProviderRejected(rawUrl, "PayPal")
    }
  })

  it("fails closed for unknown, differently-cased and non-string providers", () => {
    expectProviderRejected("https://www.paypal.com/checkoutnow", "paypal")
    expectProviderRejected("https://pay.payos.vn/web/checkout", "payos")
    expectProviderRejected("https://www.paypal.com/checkoutnow", "")
    expectProviderRejected("https://www.paypal.com/checkoutnow", null)
    expectProviderRejected("https://www.paypal.com/checkoutnow", undefined)
    expectProviderRejected("https://www.paypal.com/checkoutnow", 7)
    expectProviderRejected("https://www.paypal.com/checkoutnow", "Unknown")
  })

  it("never widens the provider catalog through allowedHosts", () => {
    expectProviderRejected("https://pay.evil.vn/checkout", "PayPal", {
      environment: "production",
      allowedHosts: ["pay.evil.vn"],
    })
    expectProviderRejected("https://www.paypal.com/checkoutnow", "PayOS", {
      environment: "production",
      allowedHosts: ["www.paypal.com"],
    })
  })

  it("never treats localhost or CatSpeak return origins as gateways", () => {
    expectProviderRejected(
      "http://localhost:5173/fake-gateway",
      "PayOS",
      DEVELOPMENT,
    )
    expectProviderRejected(
      "https://catspeak.com.vn/billing/result",
      "PayPal",
    )
    expectProviderRejected("https://sandbox.paypal.com/x", "PayPal")
  })

  it("still honours a null options argument", () => {
    expect(
      getSafeProviderCheckoutUrl("https://pay.payos.vn/x", "PayOS", null),
    ).toBe("https://pay.payos.vn/x")
  })
})

describe("BILLING_SANDBOX_GATEWAY_HOSTS (Ticket #25)", () => {
  it("covers every gateway's official sandbox host", () => {
    expect(BILLING_SANDBOX_GATEWAY_HOSTS).toEqual(
      expect.arrayContaining([
        "www.sandbox.paypal.com",
        "sandbox.paypal.com",
        "test-payment.momo.vn",
        "sb.payos.vn",
        "sb.pay.payos.vn",
        "sandbox.payos.vn",
      ]),
    )
  })

  it("still accepts every sandbox host through the generic gateway check", () => {
    for (const rawUrl of [
      "https://sb.payos.vn/web/checkout",
      "https://sb.pay.payos.vn/web/checkout",
      "https://sandbox.payos.vn/web/checkout",
      "https://www.sandbox.paypal.com/checkoutnow",
    ]) {
      expect(getSafeGatewayCheckoutUrl(rawUrl)).toBeNull()
      expect(
        getSafeGatewayCheckoutUrl(rawUrl, {
          environment: "production",
          allowSandbox: true,
        }),
      ).toBe(rawUrl)
    }
  })
})
