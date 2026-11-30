import config from "../config";

export interface SmsProvider {
  sendSms(phone: string, message: string): Promise<void>;
}

const consoleSmsProvider: SmsProvider = {
  async sendSms(phone: string, message: string): Promise<void> {
    if (config.env === "development") {
      console.log(`[SMS:console] To=${phone} Message="${message}"`);
    }
  },
};

export const getSmsProvider = (): SmsProvider => {
  switch (config.sms.provider) {
    case "console":
    default:
      return consoleSmsProvider;
  }
};
