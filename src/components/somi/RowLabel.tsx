'use client'
import React from 'react'
import { useRowLabel } from '@payloadcms/ui'

/** Viser starten av teksten i stedet for «Punkt 01» i lister på behandlingssidene. */
export function TextRowLabel() {
  const { data, rowNumber } = useRowLabel<{ text?: string; title?: string; q?: string }>()
  const text = (data?.title || data?.q || data?.text || '').trim()
  if (!text) return <span>Punkt {(rowNumber ?? 0) + 1}</span>
  return <span>{text.length > 80 ? `${text.slice(0, 80)}…` : text}</span>
}
