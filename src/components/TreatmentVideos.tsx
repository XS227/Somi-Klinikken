import React from 'react'
import type { TreatmentVideo } from '@/lib/content/behandlinger'
import type { SomiVideo } from '@/lib/content/videos'
import { SomiVideoPlayer } from '@/components/SomiVideoPlayer'

/** Behandlingssidenes videoer vises i den samme SOMI-videospilleren som på /om (kompakt variant). */
export function TreatmentVideos({ videos, heading, rotateRight, tag = 'Fra klinikken' }: { videos: TreatmentVideo[]; heading?: string; rotateRight?: boolean; tag?: SomiVideo['tag'] }) {
  if (!videos.length) return null
  const list: SomiVideo[] = videos.map((v) => ({
    id: v.src.replace(/^.*\//, '').replace(/\.mp4$/, ''),
    src: v.src, poster: v.poster, title: v.heading, caption: v.caption, tag, captions: v.captions,
  }))
  return (
    <div className={rotateRight ? 'treatment-video--right' : undefined} style={{ marginBottom: 48 }}>
      <SomiVideoPlayer videos={list} heading={heading} compact />
    </div>
  )
}
