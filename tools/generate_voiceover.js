import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import fs from 'fs';
import path from 'path';

async function run() {
  const tts = new MsEdgeTTS();
  await tts.setMetadata('ar-EG-ShakirNeural', OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

  const script = [
    {
      file: 'scene1.mp3',
      text: 'حِسبة… كل شغلك محسوب. منظومة كاشير وإدارة نقاط بيع متكاملة، تعمل محلياً بالكامل بدون إنترنت.'
    },
    {
      file: 'scene2.mp3',
      text: 'واجهة بيع سريعة تعمل باللمس، وتتيح إتمام الفاتورة في ثوانٍ معدودة وبدون أي تأخير.'
    },
    {
      file: 'scene3.mp3',
      text: 'دورة عمل متكاملة للمطاعم والكافيهات، تدعم شاشات المطبخ، الطاولات، والتوصيل السريع.'
    },
    {
      file: 'scene4.mp3',
      text: 'إدارة متطورة للسوبر ماركت والتجزئة، مع دعم قارئ الباركود والموازين الإلكترونية بدقة متناهية.'
    },
    {
      file: 'scene5.mp3',
      text: 'مصفوفة متكاملة للمقاسات والألوان لمحلات الأزياء، مع جرد دقيق للمخازن وحماية من الهدر.'
    },
    {
      file: 'scene6.mp3',
      text: 'طباعة فورية للإيصالات الحرارية ونبضة لدرج النقدية، مع ترخيص دائم مدى الحياة. حِسبة… كل شغلك محسوب.'
    }
  ];

  const outDir = '/tmp/vo_audio';
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  for (const item of script) {
    const dest = path.join(outDir, item.file);
    console.log(`Synthesizing ${item.file}...`);
    const { audioStream } = tts.toStream(item.text);
    const writeStream = fs.createWriteStream(dest);
    await new Promise((resolve, reject) => {
      audioStream.pipe(writeStream);
      audioStream.on('end', resolve);
      audioStream.on('error', reject);
    });
    console.log(`Saved ${dest}`);
  }

  console.log('All audio segments generated successfully!');
}

run().catch(err => {
  console.error('TTS Error:', err);
  process.exit(1);
});
