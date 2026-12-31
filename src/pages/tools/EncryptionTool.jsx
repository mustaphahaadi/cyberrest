"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Copy, Lock, Unlock, RefreshCw, AlertCircle, Check, Info } from "lucide-react"

const PBKDF2_ITERATIONS = 100000
const SALT_BYTES = 16
const IV_BYTES = 12
const ENVELOPE_PREFIX = "CR1"

function bytesToBase64(bytes) {
  let binary = ""
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function base64ToBytes(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function deriveKey(password, salt, keyLength) {
  const encoder = new TextEncoder()
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  )
  return globalThis.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: keyLength },
    false,
    ["encrypt", "decrypt"]
  )
}

async function encryptText(plaintext, password, algorithm) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto API is unavailable. Please use HTTPS or localhost.")
  }
  if (!plaintext || !password) {
    throw new Error("Text and password are required.")
  }

  const keyLength = algorithm === "aes-128-gcm" ? 128 : 256
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const key = await deriveKey(password, salt, keyLength)
  const encoder = new TextEncoder()
  const ciphertext = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  )

  return [
    ENVELOPE_PREFIX,
    algorithm,
    bytesToBase64(salt),
    bytesToBase64(iv),
    bytesToBase64(new Uint8Array(ciphertext)),
  ].join(":")
}

async function decryptText(envelope, password) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto API is unavailable. Please use HTTPS or localhost.")
  }
  if (!envelope || !password) {
    throw new Error("Encrypted text and password are required.")
  }

  const parts = envelope.trim().split(":")
  if (parts.length !== 5 || parts[0] !== ENVELOPE_PREFIX) {
    throw new Error("Invalid encrypted payload format. Expected a CyberRest CR1 AES-GCM payload.")
  }

  const [, alg, saltB64, ivB64, cipherB64] = parts
  if (alg !== "aes-256-gcm" && alg !== "aes-128-gcm") {
    throw new Error(`Unsupported algorithm "${alg}" in payload.`)
  }

  const keyLength = alg === "aes-128-gcm" ? 128 : 256
  const salt = base64ToBytes(saltB64)
  const iv = base64ToBytes(ivB64)
  const ciphertext = base64ToBytes(cipherB64)
  const key = await deriveKey(password, salt, keyLength)

  try {
    const plaintextBuffer = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    )
    return new TextDecoder().decode(plaintextBuffer)
  } catch {
    throw new Error("Decryption failed. Check that your password is correct and the payload was not modified.")
  }
}

export default function EncryptionTool() {
  const [inputText, setInputText] = useState("")
  const [outputText, setOutputText] = useState("")
  const [password, setPassword] = useState("")
  const [algorithm, setAlgorithm] = useState("aes-256-gcm")
  const [mode, setMode] = useState("encrypt")
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)

  const handleProcess = async () => {
    setError("")
    setIsProcessing(true)

    try {
      if (mode === "encrypt") {
        const encrypted = await encryptText(inputText, password, algorithm)
        setOutputText(encrypted)
      } else {
        const decrypted = await decryptText(inputText, password)
        setOutputText(decrypted)
      }
    } catch (err) {
      setError(err.message)
      setOutputText("")
    } finally {
      setIsProcessing(false)
    }
  }

  const copyToClipboard = async () => {
    if (!outputText) return
    try {
      await navigator.clipboard.writeText(outputText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError("Could not copy to clipboard. Please copy the output manually.")
    }
  }

  const clearAll = () => {
    setInputText("")
    setOutputText("")
    setPassword("")
    setError("")
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>Encryption / Decryption Tool</CardTitle>
          <CardDescription>
            Real browser-side AES-GCM authenticated encryption with PBKDF2-SHA256 key derivation (100,000 iterations)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs
            value={mode}
            onValueChange={(value) => {
              setMode(value)
              setError("")
              setOutputText("")
            }}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="encrypt">
                <Lock className="mr-2 h-4 w-4" />
                Encrypt
              </TabsTrigger>
              <TabsTrigger value="decrypt">
                <Unlock className="mr-2 h-4 w-4" />
                Decrypt
              </TabsTrigger>
            </TabsList>

            <TabsContent value="encrypt" className="space-y-4 pt-4">
              <div className="space-y-2">
                <Textarea
                  placeholder="Enter text to encrypt"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="min-h-[120px]"
                />
                <p className="text-xs text-muted-foreground">
                  Supports full UTF-8 text. Each encryption generates a fresh random salt and 96-bit IV.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="decrypt" className="space-y-4 pt-4">
              <div className="space-y-2">
                <Textarea
                  placeholder="Paste CR1:... encrypted payload to decrypt"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="min-h-[120px] font-mono text-xs"
                />
                <p className="text-xs text-muted-foreground">
                  The algorithm, salt, and IV are read automatically from the CR1 payload.
                </p>
              </div>
            </TabsContent>

            <div className="grid gap-4 py-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Password / Passphrase</label>
                <Input
                  type="password"
                  placeholder="Enter encryption password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  You will need this exact passphrase to decrypt the data.
                </p>
              </div>

              {mode === "encrypt" && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Encryption Algorithm</label>
                  <Select value={algorithm} onValueChange={setAlgorithm}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select algorithm" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="aes-256-gcm">AES-256-GCM (Recommended)</SelectItem>
                      <SelectItem value="aes-128-gcm">AES-128-GCM</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Authenticated encryption detects tampering automatically.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 pt-2">
              <div className="flex gap-2">
                <Button
                  onClick={handleProcess}
                  disabled={!inputText || !password || isProcessing}
                  className="flex-1"
                >
                  {mode === "encrypt" ? (
                    <>
                      <Lock className="mr-2 h-4 w-4" />
                      {isProcessing ? "Encrypting..." : "Encrypt Text"}
                    </>
                  ) : (
                    <>
                      <Unlock className="mr-2 h-4 w-4" />
                      {isProcessing ? "Decrypting..." : "Decrypt Text"}
                    </>
                  )}
                </Button>
                <Button variant="outline" onClick={clearAll}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Clear All
                </Button>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  All encryption and decryption run locally via the Web Crypto API. Your plaintext and password never leave your browser.
                </AlertDescription>
              </Alert>
            </div>

            <div className="space-y-2 pt-4">
              <label className="text-sm font-medium">
                {mode === "encrypt" ? "Encrypted Output" : "Decrypted Output"}
              </label>
              <div className="relative">
                <Textarea
                  value={outputText}
                  readOnly
                  className={`min-h-[120px] pr-12 ${mode === "encrypt" ? "font-mono text-xs" : ""}`}
                  placeholder={
                    mode === "encrypt" ? "Encrypted payload will appear here" : "Decrypted text will appear here"
                  }
                />
                {outputText && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Copy output"
                    className="absolute right-2 top-2"
                    onClick={copyToClipboard}
                  >
                    {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                  </Button>
                )}
              </div>
            </div>
          </Tabs>
        </CardContent>
        <CardFooter className="flex flex-col items-start">
          <div className="text-sm space-y-2 w-full">
            <h3 className="font-medium">Security Tips:</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Use a long, unique passphrase stored in a password manager</li>
              <li>Never share your passphrase over the same channel as the encrypted payload</li>
              <li>AES-256-GCM provides both confidentiality and integrity verification</li>
            </ul>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}
