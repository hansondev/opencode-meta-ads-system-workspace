# Client Account Based Workspace Generation User Prompt

````
I want you to help me to generate a prompt template by using `prompt-engineer` skills with the main objective is to automate the generation of Meta Ads AI Workspace folder that able to scaffold the structure or architecture that easier for the user to create the duplication by scaffolding the whole necessary account based core folders, nested subfolders and files required for agent to organize, handling user requested tasking and monitoring etc.

 Here are the following context and details that you need to take on in order to generate the prompt template for creating the output or result in the correct way while maintaining the consistency:
1. In the prompt template, the agent initialize a sequence of question-gates to the user with the following questions:
  - Q1: What is the client account name.(Open-ended Answer Providing By the User)
  - Q2: Please confirm the client account workspace folder name.(Single Option: `Yes, Confirm` OR `No, please rename` - The folder name must in kebab-case, eg: `example-client-name`)
  - Q3: Select AI agent framework for scaffolding this client account workspace. (Single Option: `Opencode` OR `PI Agent` OR `Hermes Agent` 
  - Q4: What are the folders need to include for this client's account workspace folder? (Multi-options: The agent require priory scanning through the demo account workspace based on the user selected AI agent framework in `Q3` which enable to scaffold the actual workspace folder structure and listing down the available folders)
  - Q5: Do you need to scaffold the agents and skills folders as well? (Single Option: `Yes, please include` OR `No Need At the Moment` - The agent require priory scanning through the demo account workspace based on the user selected AI agent framework in `Q3` which include all the necessary agents and skills that ready to duplicate and reuse in the new client account.)
  - Q6: Please confirm all the answers from Q1 to Q5.(Single Option: `Yes, confirm` OR `No, need to revise.` - The agent will summarize and compile all the answers that user had provided and display it as summary before the answer options will prompt)

2. After this initial user question gates had completed, the agent will starting to build the client account workspace folder structure based on the user listed answers by scaffolding the demo client meta ads account workspace.

3. Here is the `demo-client-ads-account-workspace` had been scaffolded and structured folder mapping as below:
3.1: For Opencode Agent 
```
client-account-name
  |- .opencode
    |-- agents
    |-- skills
  |- workspace
    |-- ads-audit
    |-- client-context
      |--- brand-profile
      |--- brand-voice
      |--- brand-guidelines
    |-- research
      |--- client-research
      |--- industry-research
      |--- competitor-analysis
    |-- ad-creatives
      |--- creative-briefs
      |--- video-storyboards
    |-- ad-copies
      |--- <LLLyyy>-ad-copy-plan
    |-- ad-reports
      |--- <LLLyyy>
        |---- weekly
    |-- campaign-setup-logs
    |-- campaign-optimization-logs

```
3.2: For Pi Agent 
```
client-account-name
  |- .pi
    |-- agents
    |-- skills
  |- workspace
    |-- ads-audit
    |-- client-profile
      |--- brand-profile
      |--- brand-voice
      |--- brand-guidelines
    |-- research
      |--- client-research
      |--- industry-research
      |--- competitor-analysis
    |-- ad-creatives
      |--- creative-briefs
      |--- video-storyboards
    |-- ad-copies
      |--- <LLLyyy>-ad-copy-plan
    |-- ad-reports
      |--- <LLLyyy>
        |---- weekly
    |-- campaign-setup-logs
    |-- campaign-optimization-logs

```  
3.3: For Hermes Agent 
```
client-account-name
  |- .hermes
    |-- agents
    |-- skills
  |- workspace
    |-- ads-audit
    |-- client-profile
      |--- brand-profile
      |--- brand-voice
      |--- brand-guidelines
    |-- research
      |--- client-research
      |--- industry-research
      |--- competitor-analysis
    |-- ad-creatives
      |--- creative-briefs
      |--- video-storyboards
    |-- ad-copies
      |--- <LLLyyy>-ad-copy-plan
    |-- ad-reports
      |--- <LLLyyy>
        |---- weekly
    |-- campaign-setup-logs
    |-- campaign-optimization-logs

``` 
````