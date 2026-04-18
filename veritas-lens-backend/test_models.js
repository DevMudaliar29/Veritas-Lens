const { GoogleGenerativeAI } = require('@google/generative-ai');
const genAI = new GoogleGenerativeAI('AIzaSyDFubOJmpy28PDtq3fzAerGka2rQ6BwFx4');

const geminiModel = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  tools: [{ googleSearch: {} }]
});

async function run() {
  try {
    const result = await geminiModel.generateContent('Say hello');
    console.log('SUCCESS:', result.response.text());
  } catch (err) {
    console.error('ERROR 2.5:', err.message);
  }

  const geminiFallbackModel = genAI.getGenerativeModel({
    model: 'gemini-pro'
  });

  try {
    const result = await geminiFallbackModel.generateContent('Say hello');
    console.log('SUCCESS fallback:', result.response.text());
  } catch (err) {
    console.error('ERROR 1.5:', err.message);
  }
}
run();
