"use client"

import { useState, useEffect, useCallback } from "react"
import { RefreshCw, Check, Copy } from "lucide-react"
import { ToolHeader } from "@/components/tool-kit"
import { recordRun } from "@/lib/api"
import { characterSets, generatePassword } from "@/lib/security/passwords"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"

export default function PasswordGenerator() {
  const [passwordLength, setPasswordLength] = useState(16)
  const [includeUppercase, setIncludeUppercase] = useState(true)
  const [includeLowercase, setIncludeLowercase] = useState(true)
  const [includeNumbers, setIncludeNumbers] = useState(true)
  const [includeSymbols, setIncludeSymbols] = useState(true)
  const [excludeSimilar, setExcludeSimilar] = useState(false)
  const [password, setPassword] = useState("")
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState("")

  const regenerate = useCallback(() => {
    try {
      setError("")
      setPassword(generatePassword({
        length: passwordLength, lowercase: includeLowercase, uppercase: includeUppercase, numbers: includeNumbers, symbols: includeSymbols, excludeSimilar,
      }))
    } catch (err) {
      setPassword("")
      setError(err.message)
    }
    setCopied(false)
  }, [passwordLength, includeLowercase, includeUppercase, includeNumbers, includeSymbols, excludeSimilar])

  const copyToClipboard = async () => {
    if (!password) return
    try {
      await navigator.clipboard.writeText(password)
      recordRun("password-generator", `Generated a ${passwordLength}-character password`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError("Could not copy to clipboard. Please copy the password manually.")
    }
  }

  useEffect(() => {
    regenerate()
  }, [regenerate])

  const charsetSize = characterSets({ lowercase: includeLowercase, uppercase: includeUppercase, numbers: includeNumbers, symbols: includeSymbols, excludeSimilar }).join("").length
  const entropyBits = Math.round(passwordLength * Math.log2(Math.max(charsetSize, 1)))
  const selectedTypes = [includeUppercase, includeLowercase, includeNumbers, includeSymbols].filter(Boolean).length

  const getPasswordStrength = () => {
    if (entropyBits >= 96) return { text: "Very Strong", color: "text-success" }
    if (entropyBits >= 64) return { text: "Strong", color: "text-success" }
    if (entropyBits >= 48) return { text: "Moderate", color: "text-warning" }
    return { text: "Weak", color: "text-destructive" }
  }

  const strength = getPasswordStrength()

  return (
    <div className="space-y-6">
      <ToolHeader title="Password Generator" privacy="Passwords are made on this device and never saved.">Create a strong random password.</ToolHeader>
      <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Secure Password Generator</CardTitle>
          <CardDescription>
            Uses Web Crypto API (`crypto.getRandomValues`) with unbiased sampling
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password-length" className="text-sm font-medium">
                Password Length: {passwordLength}
              </Label>
            </div>
            <Slider
              id="password-length"
              min={8}
              max={64}
              step={1}
              value={[passwordLength]}
              onValueChange={(value) => setPasswordLength(value[0])}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>8</span>
              <span>36</span>
              <span>64</span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="include-uppercase" className="text-sm font-medium">
                Include Uppercase Letters
              </Label>
              <Switch
                id="include-uppercase"
                checked={includeUppercase}
                onCheckedChange={setIncludeUppercase}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="include-lowercase" className="text-sm font-medium">
                Include Lowercase Letters
              </Label>
              <Switch
                id="include-lowercase"
                checked={includeLowercase}
                onCheckedChange={setIncludeLowercase}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="include-numbers" className="text-sm font-medium">
                Include Numbers
              </Label>
              <Switch
                id="include-numbers"
                checked={includeNumbers}
                onCheckedChange={setIncludeNumbers}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="include-symbols" className="text-sm font-medium">
                Include Symbols
              </Label>
              <Switch
                id="include-symbols"
                checked={includeSymbols}
                onCheckedChange={setIncludeSymbols}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="exclude-similar" className="text-sm font-medium">
                Exclude Similar Characters (i, l, 1, L, o, 0, O)
              </Label>
              <Switch
                id="exclude-similar"
                checked={excludeSimilar}
                onCheckedChange={setExcludeSimilar}
              />
            </div>
          </div>

          <Button onClick={regenerate} className="w-full">
            <RefreshCw className="mr-2 h-4 w-4" />
            Generate New Password
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your Generated Password</CardTitle>
          <CardDescription>Copy this password and store it in a secure password manager</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Input
              value={password}
              readOnly
              aria-label="Generated password"
              className="pr-10 font-mono text-base"
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Copy password"
              className="absolute right-0 top-0 h-full"
              onClick={copyToClipboard}
            >
              {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="bg-muted p-4 rounded-md">
            <div className="text-sm font-medium mb-2">Password Strength</div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Length</span>
                <span className={passwordLength >= 12 ? "text-success" : "text-warning"}>
                  {passwordLength} characters
                </span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span>Character Types</span>
                <span className={selectedTypes >= 3 ? "text-success" : "text-warning"}>
                  {selectedTypes}/4
                </span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span>Estimated Entropy</span>
                <span className={strength.color}>{entropyBits} bits</span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span>Overall Strength</span>
                <span className={strength.color}>{strength.text}</span>
              </div>
            </div>
          </div>

          <Button variant="outline" className="w-full" onClick={copyToClipboard}>
            <Copy className="mr-2 h-4 w-4" />
            {copied ? "Copied!" : "Copy to Clipboard"}
          </Button>
        </CardContent>
      </Card>
      </div>
    </div>
  )
}
