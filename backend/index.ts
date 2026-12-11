import { OpenRouter } from "@openrouter/sdk";
import { product } from "./product";
import { tools } from "./tool";

const openrouter = new OpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY!,
});

const MODEL = "nvidia/nemotron-3.5-super-vl:free";

const SYSTEM_PROMPT = `
You are an AI product recommendation assistant.

Rules:
1. Supported categories are laptop and mobile.
2. Extract category and budget in INR.
3. Never guess missing information.
4. Ask for any missing category or budget.
5. When both values are available, call search_products.
6. Never invent product names, prices, or specifications.
7. Recommend only products returned by search_products.
8. If no products match, say so honestly.
9. Do not fabricate tool calls as text or XML.
`;

type SearchArgs = {
  category: "laptop" | "mobile";
  max_budget: number;
  


};

function productSearch({ category, max_budget }: SearchArgs) {
  return product.filter(
    (item) =>
      item.category.toLowerCase() === category &&
      item.priceINR <= max_budget 
  );
}

type specificationsArgs={
  ramGB?:number,
  storageGB?:number
}

function specificationsSearch({ramGB,storageGB}:specificationsArgs){
  return product.filter((item)=>
  (ramGB ==undefined ||item.specs.ramGB ==ramGB)
   && ( storageGB===undefined ||item.specs.storageGB==storageGB)
)
}


async function ai(messages:any[],toolChoice:"auto"|"required"="required"){
  const response=await openrouter.chat.send({
   chatRequest:{
    model:MODEL,
    messages,
    tools,
    toolChoice,
    stream:false

  }
})
if (response instanceof ReadableStream) {
   throw new Error("Expected a non-streaming response");
 
 }
 return response
}


async  function llmCall(text:string){
   const messages: any[] = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: text },
  ];

  const result=await ai(messages)
  if (!("choices" in result)) {
  throw new Error("Expected a non-streaming response");
}

  const assistantMessage=result.choices[0]?.message
  if(!assistantMessage){
    throw new Error("No response received from the model");
  }
  const toolCalls=assistantMessage.toolCalls??[]

  if(toolCalls.length===0){
     console.log("Assistant:", assistantMessage.content);
    return assistantMessage.content;
  }
  messages.push(assistantMessage)

  for(const toolCall of toolCalls){
    const toolName=toolCall.function.name
    if(toolName !== "search_products"){
       throw new Error(`Unknown tool: ${toolName}`);
    }
    const args=JSON.parse(toolCall.function.arguments)as SearchArgs

    if (
      !["laptop", "mobile"].includes(args.category) ||
      typeof args.max_budget !== "number" ||
      !Number.isFinite(args.max_budget) ||
      args.max_budget < 0
    ) {
      throw new Error("Invalid search_products arguments");
    }

        console.log("Tool:", toolName);
    console.log("Arguments:", args);

    const products=productSearch(args)
    console.log(products.length);
    messages.push({
      role:"tool",
      toolCallId:toolCall.id,
    name:toolName,
    content:JSON.stringify(products)

    })

    const finalResult=await ai(messages,"auto")
    if (!("choices" in finalResult)) {
  throw new Error("Expected a non-streaming response");
}

    const finalMessage=finalResult.choices[0]?.message
    const finalAnswer=finalMessage?.content  ?? "No Recommedndation was generated"
    console.log("finalAnswer",finalAnswer);
    
  }
}

llmCall("Find 5G phones with at least a 50MP camera.").catch(console.error)

// console.log(specificationsSearch({ramGB:16}));
