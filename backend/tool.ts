export const tools = [
  {
    type: "function" as const,
    function: {
      name: "search_products",
      description: "Search products by category and maximum budget",
      parameters: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: ["laptop", "mobile"]
          },
          max_budget: {
            type: "number"
          }
        },
        required: ["category", "max_budget"],
        additionalProperties: false
      },
      strict: true
    }
  }
];