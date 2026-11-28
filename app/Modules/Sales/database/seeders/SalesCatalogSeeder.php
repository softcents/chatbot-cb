<?php

namespace App\Modules\Sales\database\seeders;

use App\Modules\Sales\Models\Product;
use App\Modules\Sales\Models\ProductCategory;
use App\Modules\Sales\Models\ProductRequirementQuestion;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class SalesCatalogSeeder extends Seeder
{
    public function run(int $workspaceId = 1): void
    {
        // ── 1. CATEGORY: PBX SOLUTIONS (PRIMARY PRIORITY) ──────────────────────
        $pbxCat = ProductCategory::updateOrCreate(
            ['workspace_id' => $workspaceId, 'slug' => 'pbx-solutions'],
            [
                'name' => 'PBX Solutions',
                'description' => 'Complete enterprise IP Telephony, Cloud PBX, and Call Center Solutions.',
                'sales_priority' => 1,
                'is_active' => true,
            ]
        );

        $pbxProducts = [
            [
                'name' => 'Cloud PBX',
                'slug' => 'cloud-pbx',
                'description' => 'Hosted enterprise PBX telephony in the cloud with web portal, mobile app extensions, IVR, call recording, and zero hardware maintenance.',
                'features' => ['No physical server required', 'Mobile & Desktop Softphone', 'Custom IVR menus', 'HD Call Recording', 'Extension to Extension free calls', 'CRM Integration'],
                'pricing_json' => ['base_price' => 1500, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 2000],
                'sales_priority' => 1,
                'ai_sales_instructions' => 'Top recommended solution for businesses asking for office telephone, PBX, or SIP account. Explain cost savings, flexibility, and call recording benefits.',
            ],
            [
                'name' => 'IP PBX',
                'slug' => 'ip-pbx',
                'description' => 'Dedicated on-premise or cloud IP PBX phone system for medium and large offices with full control and local SIP gateway support.',
                'features' => ['On-Premise / Cloud Deployment', 'SIP Trunk Support', 'Unlimited Extensions', 'Call Queue & Hunt Groups', 'Conference Bridge', 'Automated Backup'],
                'pricing_json' => ['base_price' => 25000, 'currency' => 'BDT', 'period' => 'one-time', 'setup_fee' => 5000],
                'sales_priority' => 2,
                'ai_sales_instructions' => 'Recommended when customer insists on on-premise server or has existing FXO/FXS gateway hardware.',
            ],
            [
                'name' => 'SIP Account',
                'slug' => 'sip-account',
                'description' => 'Standard SIP credentials for IP phones, softphones, or external PBX connections with crystal-clear call routing.',
                'features' => ['G.711 / G.729 Codec Support', 'Direct IP PBX Trunking', 'High Concurrent Channels', 'Instant Activation'],
                'pricing_json' => ['base_price' => 500, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 500],
                'sales_priority' => 3,
                'ai_sales_instructions' => 'Consultative rule: If customer asks for standalone SIP Account, first politely explain the enhanced benefits of Cloud PBX (includes extensions, IVR, recording). If they still want only SIP Account, graciously accept and record their exact requirement.',
            ],
            [
                'name' => 'IP Telephone Number',
                'slug' => 'ip-telephone-number',
                'description' => 'Official BTRC-compliant 096XX IP telephone numbers for company branding and customer hotline.',
                'features' => ['Official 096XX Series', 'Multi-channel concurrent inbound', 'Lifetime allocation', 'National & International access'],
                'pricing_json' => ['base_price' => 1000, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 1000],
                'sales_priority' => 2,
            ],
            [
                'name' => 'Virtual Number',
                'slug' => 'virtual-number',
                'description' => 'Cloud virtual phone numbers with instant forwarding to mobile or softphone extensions.',
                'features' => ['Instant setup', 'Call Forwarding', 'Call Logs & Analytics', 'No SIM card needed'],
                'pricing_json' => ['base_price' => 800, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 500],
                'sales_priority' => 3,
            ],
            [
                'name' => 'Call Center Solutions',
                'slug' => 'call-center-solutions',
                'description' => 'Complete inbound & outbound call center software suite with live agent monitoring, predictive dialer, and SLA analytics.',
                'features' => ['Live Agent Dashboard', 'Predictive & Auto Dialer', 'Skills-Based Call Routing', 'Realtime Whispering & Barge-in', 'Customer Survey (CSAT)'],
                'pricing_json' => ['base_price' => 5000, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 10000],
                'sales_priority' => 1,
                'ai_sales_instructions' => 'Priority recommendation for businesses with 5+ support or sales agents.',
            ],
            [
                'name' => 'IVR (Interactive Voice Response)',
                'slug' => 'ivr',
                'description' => 'Multi-level voice menu greeting customers and directing calls to relevant departments ("Press 1 for Sales, 2 for Support").',
                'features' => ['Multi-level voice tree', 'Day/Night & Holiday routing', 'Custom studio voice greeting in Bangla & English', 'Voicemail to Email'],
                'pricing_json' => ['base_price' => 1000, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 1500],
                'sales_priority' => 2,
            ],
            [
                'name' => 'Call Recording',
                'slug' => 'call-recording',
                'description' => 'Secure encrypted cloud call recording storage with instant playback, search, and quality assurance.',
                'features' => ['100% Inbound/Outbound Recording', 'Search by Agent/Customer/Date', 'Encrypted Cloud Storage', 'Downloadable MP3'],
                'pricing_json' => ['base_price' => 800, 'currency' => 'BDT', 'period' => 'monthly'],
                'sales_priority' => 3,
            ],
            [
                'name' => 'Extension Management',
                'slug' => 'extension-management',
                'description' => 'Centralized administration of branch extensions, remote employees, and intercom routing.',
                'features' => ['Web-based self-care portal', 'Call Permissions & Barring', 'Intercom & Paging', 'Extension mobility'],
                'pricing_json' => ['base_price' => 200, 'currency' => 'BDT', 'period' => 'monthly'],
                'sales_priority' => 3,
            ],
            [
                'name' => 'Business Telephony',
                'slug' => 'business-telephony',
                'description' => 'End-to-end enterprise telephony architecture consultation and hardware deployment (IP Phones, Headsets, Gateways).',
                'features' => ['Hardware supply & installation', 'Network QoS optimization', '24/7 SLA Support', 'Annual Maintenance Contract'],
                'pricing_json' => ['base_price' => 15000, 'currency' => 'BDT', 'period' => 'one-time'],
                'sales_priority' => 2,
            ],
            [
                'name' => 'Call Routing',
                'slug' => 'call-routing',
                'description' => 'Advanced intelligent call distribution based on caller ID, time of day, agent availability, and VIP priority.',
                'features' => ['Round-robin routing', 'Sticky agent routing', 'Failover forwarding', 'Geo-routing'],
                'pricing_json' => ['base_price' => 1000, 'currency' => 'BDT', 'period' => 'monthly'],
                'sales_priority' => 3,
            ],
        ];

        foreach ($pbxProducts as $p) {
            Product::updateOrCreate(
                ['workspace_id' => $workspaceId, 'slug' => $p['slug']],
                array_merge($p, ['category_id' => $pbxCat->id, 'status' => 'active'])
            );
        }

        // Questions for PBX Solutions
        $pbxQuestions = [
            ['field_key' => 'customer_name', 'label' => 'Customer Name', 'question_text' => 'May I know your good name please?', 'question_type' => 'text', 'is_required' => true, 'order' => 1],
            ['field_key' => 'company_name', 'label' => 'Company Name', 'question_text' => 'What is the name of your company or organization?', 'question_type' => 'text', 'is_required' => true, 'order' => 2],
            ['field_key' => 'phone', 'label' => 'Mobile Number', 'question_text' => 'What is your direct phone/WhatsApp number?', 'question_type' => 'text', 'is_required' => true, 'order' => 3],
            ['field_key' => 'email', 'label' => 'Email Address', 'question_text' => 'What is your official email address to send the proposal?', 'question_type' => 'text', 'is_required' => false, 'order' => 4],
            ['field_key' => 'num_extensions', 'label' => 'Required Extensions', 'question_text' => 'Approximately how many employees or extensions will use the phone system?', 'question_type' => 'number', 'is_required' => true, 'order' => 5],
            ['field_key' => 'concurrent_channels', 'label' => 'Concurrent Call Channels', 'question_text' => 'How many simultaneous incoming and outgoing calls do you expect?', 'question_type' => 'number', 'is_required' => false, 'order' => 6],
            ['field_key' => 'ivr_required', 'label' => 'IVR Requirement', 'question_text' => 'Do you need a welcome voice greeting menu (e.g. Press 1 for Sales)?', 'question_type' => 'boolean', 'is_required' => false, 'order' => 7],
            ['field_key' => 'call_recording_required', 'label' => 'Call Recording', 'question_text' => 'Do you require call recording for quality and monitoring?', 'question_type' => 'boolean', 'is_required' => false, 'order' => 8],
            ['field_key' => 'ip_number_required', 'label' => 'IP Number Requirement', 'question_text' => 'Do you need a new 096XX IP telephone number or connecting an existing number?', 'question_type' => 'text', 'is_required' => false, 'order' => 9],
            ['field_key' => 'monthly_budget', 'label' => 'Monthly Budget', 'question_text' => 'Do you have an estimated monthly budget in mind for this setup?', 'question_type' => 'text', 'is_required' => false, 'order' => 10],
            ['field_key' => 'expected_purchase_date', 'label' => 'Expected Purchase Date', 'question_text' => 'When are you planning to deploy or start using this service?', 'question_type' => 'date', 'is_required' => true, 'order' => 11],
        ];

        foreach ($pbxQuestions as $q) {
            ProductRequirementQuestion::updateOrCreate(
                ['workspace_id' => $workspaceId, 'category_id' => $pbxCat->id, 'field_key' => $q['field_key']],
                $q
            );
        }

        // ── 2. CATEGORY: SMS SOLUTIONS (PRIMARY PRIORITY) ──────────────────────
        $smsCat = ProductCategory::updateOrCreate(
            ['workspace_id' => $workspaceId, 'slug' => 'sms-solutions'],
            [
                'name' => 'SMS Solutions',
                'description' => 'Fast, reliable Operator-connected Bulk SMS, SMS API, and OTP gateways.',
                'sales_priority' => 1,
                'is_active' => true,
            ]
        );

        $smsProducts = [
            [
                'name' => 'Bulk SMS',
                'slug' => 'bulk-sms',
                'description' => 'High-throughput web portal and Excel import for marketing campaigns, customer notices, and festival promotions.',
                'features' => ['Bangla & English Unicode', 'Instant 100% Delivery Report', 'Dynamic Custom Sender ID', 'Scheduled Campaign Broadcast'],
                'pricing_json' => ['base_price' => 0.35, 'currency' => 'BDT', 'period' => 'per_sms'],
                'sales_priority' => 1,
            ],
            [
                'name' => 'SMS API',
                'slug' => 'sms-api',
                'description' => 'High-speed REST API for developers to integrate automated SMS sending into ERP, CRM, and eCommerce platforms.',
                'features' => ['Fast HTTP REST / JSON API', 'PHP/Laravel, Python, Node.js SDKs', 'Sub-second Latency', 'Webhook Delivery Status'],
                'pricing_json' => ['base_price' => 0.32, 'currency' => 'BDT', 'period' => 'per_sms'],
                'sales_priority' => 1,
            ],
            [
                'name' => 'OTP SMS',
                'slug' => 'otp-sms',
                'description' => 'Ultra-low latency dedicated priority route for two-factor authentication and login verification codes.',
                'features' => ['3-5 Seconds Delivery SLA', 'Priority Carrier Pipeline', 'High Delivery Rate', 'Anti-fraud rate limiting'],
                'pricing_json' => ['base_price' => 0.40, 'currency' => 'BDT', 'period' => 'per_sms'],
                'sales_priority' => 1,
            ],
            [
                'name' => 'Transactional SMS',
                'slug' => 'transactional-sms',
                'description' => 'Automated alerts for bank transactions, order status, invoices, payments, and delivery tracking.',
                'features' => ['24/7 Guaranteed Delivery', 'BTRC compliant non-promotional route', 'Instant API triggers'],
                'pricing_json' => ['base_price' => 0.35, 'currency' => 'BDT', 'period' => 'per_sms'],
                'sales_priority' => 2,
            ],
            [
                'name' => 'Promotional SMS',
                'slug' => 'promotional-sms',
                'description' => 'Cost-effective mass broadcasting for marketing offers, discount alerts, and customer acquisition.',
                'features' => ['Budget-friendly rates', 'Location/Demographic Target Filter', 'Campaign Analytics'],
                'pricing_json' => ['base_price' => 0.28, 'currency' => 'BDT', 'period' => 'per_sms'],
                'sales_priority' => 2,
            ],
            [
                'name' => 'Voice SMS',
                'slug' => 'voice-sms',
                'description' => 'Pre-recorded voice broadcast to thousands of mobile phones simultaneously with interactive keypad input.',
                'features' => ['Pre-recorded Audio Broadcast', 'Keypad DTMF Response Capture', 'Auto Redial on Busy'],
                'pricing_json' => ['base_price' => 0.60, 'currency' => 'BDT', 'period' => 'per_call'],
                'sales_priority' => 3,
            ],
            [
                'name' => 'SMS Gateway',
                'slug' => 'sms-gateway',
                'description' => 'Enterprise SMPP / HTTP multi-carrier gateway connection for telecom aggregators and fintech institutions.',
                'features' => ['SMPP 3.4 Protocol Support', 'Multi-operator Failover Routing', 'Dedicated TPS Allocation'],
                'pricing_json' => ['base_price' => 10000, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 15000],
                'sales_priority' => 2,
            ],
            [
                'name' => 'SMS Integration',
                'slug' => 'sms-integration',
                'description' => 'Turnkey integration service for WordPress, WooCommerce, Shopify, WHMCS, and custom web applications.',
                'features' => ['Ready Plugins & Webhooks', 'Custom Template Mapping', 'Fast Turnaround'],
                'pricing_json' => ['base_price' => 3000, 'currency' => 'BDT', 'period' => 'one-time'],
                'sales_priority' => 3,
            ],
            [
                'name' => 'International SMS',
                'slug' => 'international-sms',
                'description' => 'Worldwide SMS delivery covering 200+ countries with Tier-1 direct carrier routes.',
                'features' => ['200+ Countries Covered', 'Direct SS7 Carrier Routes', 'Real-time DLR Tracking'],
                'pricing_json' => ['base_price' => 3.50, 'currency' => 'BDT', 'period' => 'per_sms'],
                'sales_priority' => 2,
            ],
        ];

        foreach ($smsProducts as $p) {
            Product::updateOrCreate(
                ['workspace_id' => $workspaceId, 'slug' => $p['slug']],
                array_merge($p, ['category_id' => $smsCat->id, 'status' => 'active'])
            );
        }

        // Questions for SMS Solutions
        $smsQuestions = [
            ['field_key' => 'customer_name', 'label' => 'Contact Name', 'question_text' => 'What is your name and company name?', 'question_type' => 'text', 'is_required' => true, 'order' => 1],
            ['field_key' => 'phone', 'label' => 'Mobile Number', 'question_text' => 'Please provide your WhatsApp or phone number to send pricing packages.', 'question_type' => 'text', 'is_required' => true, 'order' => 2],
            ['field_key' => 'sms_type', 'label' => 'Required SMS Type', 'question_text' => 'Which SMS service do you need: Masking (with company name), Non-Masking, or OTP?', 'question_type' => 'select', 'options_json' => ['Masking', 'Non-Masking', 'OTP', 'Voice SMS'], 'is_required' => true, 'order' => 3],
            ['field_key' => 'monthly_sms_volume', 'label' => 'Monthly Volume', 'question_text' => 'Approximately how many SMS do you plan to send per month?', 'question_type' => 'number', 'is_required' => true, 'order' => 4],
            ['field_key' => 'api_integration_required', 'label' => 'API Integration', 'question_text' => 'Do you want to send SMS from our web portal or integrate via API into your software/website?', 'question_type' => 'select', 'options_json' => ['Web Portal', 'API Integration', 'Both'], 'is_required' => false, 'order' => 5],
            ['field_key' => 'target_countries', 'label' => 'Target Country', 'question_text' => 'Are your recipients only in Bangladesh or international as well?', 'question_type' => 'text', 'is_required' => false, 'order' => 6],
            ['field_key' => 'monthly_budget', 'label' => 'Budget', 'question_text' => 'Do you have an allocated budget for this SMS campaign/service?', 'question_type' => 'text', 'is_required' => false, 'order' => 7],
            ['field_key' => 'expected_purchase_date', 'label' => 'Expected Purchase Date', 'question_text' => 'When would you like to recharge or activate the SMS account?', 'question_type' => 'date', 'is_required' => true, 'order' => 8],
        ];

        foreach ($smsQuestions as $q) {
            ProductRequirementQuestion::updateOrCreate(
                ['workspace_id' => $workspaceId, 'category_id' => $smsCat->id, 'field_key' => $q['field_key']],
                $q
            );
        }

        // ── 3. CATEGORY: WHATSAPP PBX (PRIMARY PRIORITY) ──────────────────────
        $waCat = ProductCategory::updateOrCreate(
            ['workspace_id' => $workspaceId, 'slug' => 'whatsapp-pbx'],
            [
                'name' => 'WhatsApp PBX',
                'description' => 'Multi-agent WhatsApp Business shared inbox, automation, and conversational call center.',
                'sales_priority' => 1,
                'is_active' => true,
            ]
        );

        $waProducts = [
            [
                'name' => 'WhatsApp PBX',
                'slug' => 'whatsapp-pbx-solution',
                'description' => 'Centralized WhatsApp Business PBX system allowing multiple agents to use one official WhatsApp number with department routing.',
                'features' => ['Single Official Number', 'Multi-agent Team Inbox', 'Department Assignment', 'Auto-routing & Handover', 'Unlimited Conversations'],
                'pricing_json' => ['base_price' => 3000, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 3000],
                'sales_priority' => 1,
            ],
            [
                'name' => 'WhatsApp Call Center',
                'slug' => 'whatsapp-call-center',
                'description' => 'Dedicated WhatsApp conversational customer support platform with live chat queues, SLAs, supervisor barge-in, and CSAT.',
                'features' => ['Supervisor Live Monitoring', 'Queue Management & SLA', 'Agent Performance Metrics', 'Automated CSAT Surveys'],
                'pricing_json' => ['base_price' => 6000, 'currency' => 'BDT', 'period' => 'monthly', 'setup_fee' => 5000],
                'sales_priority' => 1,
            ],
            [
                'name' => 'WhatsApp Business Communication',
                'slug' => 'whatsapp-business-communication',
                'description' => 'Official Meta Cloud API verified WhatsApp communication with Green Tick verification assistance.',
                'features' => ['Meta Official Cloud API', 'Green Tick Verification Assistance', 'Rich Interactive Buttons', 'Media & Document sharing'],
                'pricing_json' => ['base_price' => 2000, 'currency' => 'BDT', 'period' => 'monthly'],
                'sales_priority' => 2,
            ],
            [
                'name' => 'WhatsApp Team Inbox',
                'slug' => 'whatsapp-team-inbox',
                'description' => 'Shared collaborative inbox with internal staff notes, conversation tags, canned replies, and assignment rules.',
                'features' => ['Collaborative Team Inbox', 'Private Internal Notes', 'Conversation Tagging', 'Saved Quick Replies'],
                'pricing_json' => ['base_price' => 2500, 'currency' => 'BDT', 'period' => 'monthly'],
                'sales_priority' => 2,
            ],
            [
                'name' => 'WhatsApp Automation',
                'slug' => 'whatsapp-automation',
                'description' => 'Smart keyword chatbots, 24/7 auto-replies, out-of-office triggers, and conversational workflows.',
                'features' => ['Visual Workflow Builder', '24/7 Smart Keyword Bot', 'Away & Out-of-hours Replies', 'Auto Contact Segmentation'],
                'pricing_json' => ['base_price' => 3500, 'currency' => 'BDT', 'period' => 'monthly'],
                'sales_priority' => 1,
            ],
            [
                'name' => 'WhatsApp Customer Support',
                'slug' => 'whatsapp-customer-support',
                'description' => 'Integrated CRM support ticketing via WhatsApp with automated order lookup and issue escalation.',
                'features' => ['Auto Ticket Generation', 'Order Status & Tracking Bot', 'Automated Escalation'],
                'pricing_json' => ['base_price' => 4000, 'currency' => 'BDT', 'period' => 'monthly'],
                'sales_priority' => 2,
            ],
            [
                'name' => 'WhatsApp API Integration',
                'slug' => 'whatsapp-api-integration',
                'description' => 'Custom API integration linking WhatsApp messages directly with your ERP, CRM, billing, and eCommerce websites.',
                'features' => ['Webhook Inbound & Outbound', 'Zapier / Webhook endpoints', 'Turnkey integration with PHP/Laravel, Node, Python'],
                'pricing_json' => ['base_price' => 5000, 'currency' => 'BDT', 'period' => 'one-time'],
                'sales_priority' => 2,
            ],
        ];

        foreach ($waProducts as $p) {
            Product::updateOrCreate(
                ['workspace_id' => $workspaceId, 'slug' => $p['slug']],
                array_merge($p, ['category_id' => $waCat->id, 'status' => 'active'])
            );
        }

        // Questions for WhatsApp PBX
        $waQuestions = [
            ['field_key' => 'company_name', 'label' => 'Company Name', 'question_text' => 'What is your company or business name?', 'question_type' => 'text', 'is_required' => true, 'order' => 1],
            ['field_key' => 'phone', 'label' => 'WhatsApp Number', 'question_text' => 'What is the mobile or WhatsApp number you would like to use?', 'question_type' => 'text', 'is_required' => true, 'order' => 2],
            ['field_key' => 'num_agents', 'label' => 'Number of Agents', 'question_text' => 'How many team members or agents will be replying to customer chats?', 'question_type' => 'number', 'is_required' => true, 'order' => 3],
            ['field_key' => 'daily_conversations', 'label' => 'Expected Daily Chats', 'question_text' => 'Approximately how many customer inquiries do you receive each day?', 'question_type' => 'number', 'is_required' => false, 'order' => 4],
            ['field_key' => 'automation_required', 'label' => 'Chatbot / Automation', 'question_text' => 'Do you need an automated AI chatbot to answer FAQs and collect leads 24/7?', 'question_type' => 'boolean', 'is_required' => false, 'order' => 5],
            ['field_key' => 'crm_integration', 'label' => 'CRM / Software Integration', 'question_text' => 'Do you need integration with your existing CRM, website, or ERP system?', 'question_type' => 'text', 'is_required' => false, 'order' => 6],
            ['field_key' => 'monthly_budget', 'label' => 'Budget', 'question_text' => 'Do you have an allocated budget for this WhatsApp team setup?', 'question_type' => 'text', 'is_required' => false, 'order' => 7],
            ['field_key' => 'expected_purchase_date', 'label' => 'Expected Purchase Date', 'question_text' => 'When are you planning to deploy or start using this WhatsApp solution?', 'question_type' => 'date', 'is_required' => true, 'order' => 8],
        ];

        foreach ($waQuestions as $q) {
            ProductRequirementQuestion::updateOrCreate(
                ['workspace_id' => $workspaceId, 'category_id' => $waCat->id, 'field_key' => $q['field_key']],
                $q
            );
        }
    }
}
