"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { FileCheck, Copy, CheckCircle, XCircle, Info, AlertCircle } from "lucide-react"
import { ToolHeader } from "@/components/tool-kit"
import { recordRun } from "@/lib/api"

const ALGORITHM_LABELS = {
  "SHA-256": "SHA-256 (Recommended)",
  "SHA-512": "SHA-512 (Strongest)",
  "SHA-384": "SHA-384",
  "SHA-1": "SHA-1 (Legacy)",
}

async function calculateFileHash(file, algorithm) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto API is unavailable. Please use HTTPS or localhost.")
  }
  const buffer = await file.arrayBuffer()
  const hashBuffer = await globalThis.crypto.subtle.digest(algorithm, buffer)
  const hashBytes = new Uint8Array(hashBuffer)
  return Array.from(hashBytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

export default function FileIntegrityChecker() {
  const [file, setFile] = useState(null)
  const [hashType, setHashType] = useState("SHA-256")
  const [calculatedHash, setCalculatedHash] = useState("")
  const [expectedHash, setExpectedHash] = useState("")
  const [isVerifying, setIsVerifying] = useState(false)
  const [verificationResult, setVerificationResult] = useState(null)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      setCalculatedHash("")
      setVerificationResult(null)
      setError("")
    }
  }

  const handleAlgorithmChange = (value) => {
    setHashType(value)
    setCalculatedHash("")
    setVerificationResult(null)
    setError("")
  }

  const handleCalculateHash = async () => {
    if (!file) return

    setCalculatedHash("")
    setVerificationResult(null)
    setError("")
    setIsVerifying(true)

    try {
      const hash = await calculateFileHash(file, hashType)
      setCalculatedHash(hash)
      recordRun("file-integrity-checker", `Calculated a ${hashType} hash`)
    } catch (err) {
      setError(err.message || "Failed to calculate file hash.")
    } finally {
      setIsVerifying(false)
    }
  }

  const handleVerifyHash = async () => {
    if (!file || !expectedHash.trim()) return

    setCalculatedHash("")
    setVerificationResult(null)
    setError("")
    setIsVerifying(true)

    try {
      const hash = await calculateFileHash(file, hashType)
      setCalculatedHash(hash)
      const matches = hash.toLowerCase() === expectedHash.trim().toLowerCase()
      setVerificationResult(matches)
      recordRun("file-integrity-checker", matches ? "A file matched its expected hash" : "A file did not match its expected hash", { severity: matches ? "info" : "high" })
    } catch (err) {
      setError(err.message || "Failed to verify file hash.")
    } finally {
      setIsVerifying(false)
    }
  }

  const copyToClipboard = async () => {
    if (!calculatedHash) return
    try {
      await navigator.clipboard.writeText(calculatedHash)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError("Could not copy hash to clipboard.")
    }
  }

  return (
    <div className="space-y-6">
      <ToolHeader title="File Integrity Checker" privacy="The file stays on this device.">Calculate a file's hash, or compare it with the one its publisher lists.</ToolHeader>
      <div className="grid gap-6 md:grid-cols-2">
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>File Integrity Checker</CardTitle>
          <CardDescription>
            Compute real cryptographic digests locally using the Web Crypto API to verify file integrity
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="calculate">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="calculate">
                <FileCheck className="mr-2 h-4 w-4" />
                Calculate Hash
              </TabsTrigger>
              <TabsTrigger value="verify">
                <CheckCircle className="mr-2 h-4 w-4" />
                Verify Hash
              </TabsTrigger>
            </TabsList>

            <div className="space-y-4 pt-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Select File</label>
                  <Input type="file" onChange={handleFileChange} className="flex-1" />
                  {file && (
                    <p className="text-xs text-muted-foreground">
                      Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Hash Algorithm</label>
                  <Select value={hashType} onValueChange={handleAlgorithmChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select algorithm" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ALGORITHM_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    SHA-256 is the standard choice for verifying software downloads.
                  </p>
                </div>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <TabsContent value="calculate" className="space-y-4 mt-0">
                <Button onClick={handleCalculateHash} disabled={!file || isVerifying} className="w-full">
                  <FileCheck className={`mr-2 h-4 w-4 ${isVerifying ? "animate-pulse" : ""}`} />
                  {isVerifying ? "Calculating..." : "Calculate File Hash"}
                </Button>

                {calculatedHash && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">File Hash ({hashType})</label>
                    <div className="relative">
                      <Input value={calculatedHash} readOnly className="font-mono text-xs pr-10" />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Copy hash"
                        className="absolute right-0 top-0 h-full"
                        onClick={copyToClipboard}
                      >
                        {copied ? <CheckCircle className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="verify" className="space-y-4 mt-0">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Expected Hash</label>
                  <Input
                    placeholder={`Enter expected ${hashType} hash`}
                    value={expectedHash}
                    onChange={(e) => setExpectedHash(e.target.value)}
                    className="font-mono text-xs"
                  />
                  <p className="text-xs text-muted-foreground">
                    Paste the published checksum you want to verify against.
                  </p>
                </div>

                <Button
                  onClick={handleVerifyHash}
                  disabled={!file || !expectedHash.trim() || isVerifying}
                  className="w-full"
                >
                  <CheckCircle className={`mr-2 h-4 w-4 ${isVerifying ? "animate-pulse" : ""}`} />
                  {isVerifying ? "Verifying..." : "Verify File Hash"}
                </Button>

                {calculatedHash && verificationResult !== null && (
                  <Alert
                    className={
                      verificationResult
                        ? "bg-success/10 border-success/40"
                        : "bg-destructive/10 border-destructive/40"
                    }
                  >
                    {verificationResult ? (
                      <CheckCircle className="h-4 w-4 text-success" />
                    ) : (
                      <XCircle className="h-4 w-4 text-destructive" />
                    )}
                    <AlertDescription
                      className={
                        verificationResult
                          ? "text-success"
                          : "text-destructive"
                      }
                    >
                      {verificationResult
                        ? "Hash verification successful! The file matches the expected checksum."
                        : "Hash mismatch! The file may have been modified, corrupted, or checked with the wrong algorithm."}
                    </AlertDescription>
                  </Alert>
                )}

                {calculatedHash && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Calculated Hash ({hashType})</label>
                    <div className="relative">
                      <Input value={calculatedHash} readOnly className="font-mono text-xs pr-10" />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Copy calculated hash"
                        className="absolute right-0 top-0 h-full"
                        onClick={copyToClipboard}
                      >
                        {copied ? <CheckCircle className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                )}
              </TabsContent>
            </div>
          </Tabs>
        </CardContent>
        <CardFooter className="flex flex-col items-start">
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              File hashing is performed locally in your browser via `crypto.subtle.digest`. Your files are never uploaded.
            </AlertDescription>
          </Alert>
        </CardFooter>
      </Card>
      </div>
    </div>
  )
}
